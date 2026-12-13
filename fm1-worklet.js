/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
/* AudioWorklet für die FM1-Open-Engine. Kern und Prozessor stammen aus
 * M-VAVE FM1 Open V14 sdk/Simulator.js (Commit 4c7496da).
 * Geändert 2026-12-13 für das Musik Tool: als eigenes Worklet-Modul geladen,
 * Befehl 'bridge' für SL-MkIII-Exporte, Spur-Ansichten im Frame. */
(function(){
  function coreRuntime() {
    const sameBytes=(a,b)=>{
      if(!a||a.length!==b.length)return false;
      for(let i=0;i<b.length;i++)if(a[i]!==b[i])return false;
      return true;
    };
    const label=bytes=>{
      let text='';for(const byte of bytes){if(!byte)break;text+=String.fromCharCode(byte);}return text;
    };
    return class FM1Core {
      constructor(wasm, flash, snapshot) {
        this.c = new WebAssembly.Instance(new WebAssembly.Module(wasm), {}).exports;
        const c = this.c; c._initialize();
        if (snapshot) {
          if (snapshot.byteLength % 65536 || snapshot.byteLength < c.memory.buffer.byteLength || snapshot.byteLength > 33554432) throw Error('仿真状态无效');
          c.memory.grow((snapshot.byteLength - c.memory.buffer.byteLength) / 65536);
          new Uint8Array(c.memory.buffer).set(new Uint8Array(snapshot));
        } else {
          const saved = flash?.length === 536576;
          if (saved) new Uint8Array(c.memory.buffer,c.sim_flash(),536576).set(flash);
          c.sim_boot(saved ? 0 : 1);
        }
        this.lastFrame = this.lastFlash = -1;
      }
      command(message) {
        const c = this.c; let result = 0, data;
        switch(message.type) {
          case 'control': c.sim_control(message.kind,message.index,message.value); break;
          case 'release': c.sim_release(); break;
          case 'panic': c.sim_panic(); break;
          case 'tapTempo': c.sim_tap_tempo(); break;
          case 'select': result=c.sim_select(message.track,message.source); break;
          case 'open': result=c.sim_open(message.page); if(result)throw Error('当前音源不支持此编辑页。'); break;
          case 'preset': result=c.sim_preset(message.index); break;
          case 'step': result=c.sim_step(message.index,message.toggle?1:0); break;
          case 'lcd': result=c.sim_lcd(message.context,message.action,message.index,message.owner,message.delta); break;
          case 'midi':
            if (!message.data || message.data.length>1024) throw Error('MIDI 数据无效');
            new Uint8Array(c.memory.buffer,c.sim_file(),message.data.length).set(message.data);
            result=c.sim_midi(message.data.length); break;
          case 'export':
            result=message.timbre?c.sim_timbre_export():message.patch?c.sim_patch_export():c.sim_export();
            if (!result) data=new Uint8Array(c.memory.buffer,c.sim_file(),message.timbre?223:message.patch?156:4264).slice();
            break;
          case 'snapshot':
            result=c.sim_export();
            if(!result)data={bytes:new Uint8Array(c.memory.buffer,c.sim_file(),4264).slice(),revision:this.projectRevision()};
            break;
          case 'factory':
            result=c.sim_factory_project(message.index);
            if(!result)data=new Uint8Array(c.memory.buffer,c.sim_file(),4264).slice();
            break;
          case 'factories':
            data=[];
            for(let i=0;i<64;i++){
              const at=c.sim_factory_name(i);if(!at)break;
              const bytes=new Uint8Array(c.memory.buffer,at,13);let name='';
              for(const byte of bytes){if(!byte)break;name+=String.fromCharCode(byte);}
              data.push(name);
            }
            break;
          case 'import':
            if (!message.data || (message.timbre?message.data.length!==223:message.patch?message.data.length!==156:![4048,4064,4264].includes(message.data.length))) throw Error('文件长度无效');
            new Uint8Array(c.memory.buffer,c.sim_file(),message.data.length).set(message.data);
            result=message.timbre?c.sim_timbre_import():message.patch?c.sim_patch_import():c.sim_import(message.data.length); break;
          case 'library-read':
            result=c.sim_library_read(message.bank);if(!result)data=new Uint8Array(c.memory.buffer,c.sim_file(),4096).slice();break;
          case 'library-write':
            if(!(message.data instanceof Uint8Array)||message.data.length!==4096)throw Error('音色库长度无效');
            new Uint8Array(c.memory.buffer,c.sim_file(),4096).set(message.data);result=c.sim_library_write(message.bank);break;
          case 'clear': c.sim_clear(); break;
          case 'samples': {
            if (!(message.data instanceof Uint8Array) || message.data.length<512 || message.data.length>446464) throw Error('采样库长度无效');
            const flash=new Uint8Array(c.memory.buffer,c.sim_flash()+69632,466944),previous=flash.slice();
            // Keep the final 20480 bytes (DX7 library and per-project tuning). The full backup
            // still permits rollback of a pre-cap bank on validation failure.
            flash.fill(255,0,446464);flash.set(message.data);
            result=c.sim_sample_bank(message.data.length);
            if(result){
              new Uint8Array(c.memory.buffer,c.sim_flash()+69632,466944).set(previous);
              c.sim_sample_bank(previous.length);
            }
            break;
          }
          case 'bridge': result=0; data=c[message.fn](...(message.args||[])); if(typeof data!=='number')data=undefined; break;
          case 'tick': for(let i=0;i<Math.min(32,message.blocks>>>0);i++)c.sim_render();break;
          default: throw Error('未知仿真操作');
        }
        if(result)throw Error(result===-8?'内存不足，当前项目保持不变':'当前音源或参数不支持此操作');
        return data;
      }
      projectRevision(){return this.c.sim_edit_revision()+':'+this.c.sim_project_revision();}
      frame(force=false) {
        const c=this.c,message={type:'frame',state:new Uint8Array(c.memory.buffer,c.sim_state(),225).slice()};
        const name=new Uint8Array(c.memory.buffer,c.sim_project_name(),12),position=c.sim_preset_position();
        const targets=c.sim_lcd_targets(),count=c.sim_lcd_count();
        const labels=new Uint8Array(c.memory.buffer,c.sim_knobs(),128);
        const bytes=new Uint8Array(c.memory.buffer,targets,count*64),words=new Int32Array(c.memory.buffer,targets,count*16);
        const first=c.sim_step_first(),context=c.sim_lcd_context(),mask=c.sim_lcd_mask();
        // Retain decoded labels until their C bytes or edit context changes.
        // Copies own their memory and remain valid across WASM memory growth.
        if(!this.screen||this.screen.first!==first||this.screen.context!==context||this.screen.mask!==mask||
            !sameBytes(this.labels,labels)||!sameBytes(this.targets,bytes)){
          this.labels=labels.slice();this.targets=bytes.slice();
          this.screen={first,context,mask,
            knobs:Array.from({length:4},(_,i)=>[0,1].map(field=>label(labels.subarray(i*32+field*16,i*32+field*16+16)))),
            targets:Array.from({length:count},(_,i)=>({
              rect:Array.from(words.subarray(i*16,i*16+4)),action:words[i*16+4],index:words[i*16+5],owner:words[i*16+6],
              label:label(bytes.subarray(i*64+32,i*64+48)),value:label(bytes.subarray(i*64+48,i*64+64))
            }))};
        }
        message.screen=this.screen;
        message.workspace={name:String.fromCharCode(...name).trim(),slot:position&255,factory:(position&768)===768,dirty:!!c.sim_project_dirty(),revision:this.projectRevision()};
        message.countIn=c.sim_count_in();
        message.tracks=Array.from({length:8},(_,t)=>c.sl_track_view(t)>>>0);
        message.sends=Array.from({length:8},(_,t)=>c.sl_sends(t));
        const revision=c.sim_frame_revision();
        if(force||revision!==this.lastFrame){
          const changed=c.sim_frame_changes(),bands=force||this.lastFrame<0?32767:changed;
          const source=new Uint16Array(c.memory.buffer,c.sim_pixels(),57600);
          if(bands===32767)message.pixels=source.slice();
          else {
            let count=0;for(let bits=bands;bits;bits&=bits-1)count++;
            message.pixels=new Uint16Array(count*3840);
            for(let band=0,at=0;band<15;){
              if(!(bands&(1<<band))){band++;continue;}
              const first=band;while(band<15&&(bands&(1<<band)))band++;
              const run=source.subarray(first*3840,band*3840);message.pixels.set(run,at);at+=run.length;
            }
          }
          message.pixelBands=bands;this.lastFrame=revision;
        }
        const flash=c.sim_flash_revision();
        if(flash!==this.lastFlash){message.flash=new Uint8Array(c.memory.buffer,c.sim_flash(),536576).slice();this.lastFlash=flash;}
        return message;
      }
    };
  }
  function audioThread(createCore) {
    const Core=createCore();
    class FM1Processor extends AudioWorkletProcessor {
      constructor(options) {
        super(); const config=options.processorOptions;
        this.core=new Core(config.wasm,config.flash,config.snapshot);this.c=this.core.c;
        this.blockFrames=this.c.sim_block_frames();this.position=this.blockFrames;this.fraction=0;this.ratio=44100/sampleRate;this.count=0;
        this.a=new Float32Array(2);this.b=new Float32Array(2);this.resetAudio();
        this.port.onmessage=e=>this.command(e.data);this.publish(true);this.port.postMessage({type:'ready'});
      }
      render() {
        this.audioAt=this.c.sim_render();this.position=0;
        // Rebind only after memory grows. The C output block has a fixed address.
        if(!this.buffer||this.buffer.buffer!==this.c.memory.buffer)
          this.buffer=new Float32Array(this.c.memory.buffer,this.audioAt,this.blockFrames*2);
      }
      next(target) {
        if(this.position===this.blockFrames)this.render();
        const at=this.position++*2;target[0]=this.buffer[at];target[1]=this.buffer[at+1];
      }
      resetAudio(){this.position=this.blockFrames;this.fraction=0;this.next(this.a);this.next(this.b);}
      command(message) {
        if(message.type==='stop'){this.dead=true;return;}
        try {
          const data=this.core.command(message);
          if(['panic','import','clear'].includes(message.type))this.resetAudio();
          if(message.id)this.port.postMessage({id:message.id,data},ArrayBuffer.isView(data)?[data.buffer]:[]);
          this.publish();
        }catch(error){this.port.postMessage({id:message.id,error:error.message});}
      }
      publish(force=false){const message=this.core.frame(force);this.port.postMessage(message,Object.values(message).filter(v=>ArrayBuffer.isView(v)).map(v=>v.buffer));}
      process(inputs,outputs) {
        if(this.dead)return false;
        const out=outputs[0];if(!out?.[0])return true;
        const left=out[0],right=out[1],length=left.length;
        if(this.buffer.buffer!==this.c.memory.buffer)
          this.buffer=new Float32Array(this.c.memory.buffer,this.audioAt,this.blockFrames*2);
        if(this.ratio===1&&length>=2) {
          // Keep the same two-sample lookahead and C render boundaries as the
          // resampler, while copying whole runs at the native 44.1 kHz rate.
          left[0]=this.a[0];left[1]=this.b[0];
          if(right){right[0]=this.a[1];right[1]=this.b[1];}
          for(let i=2;i<length;) {
            if(this.position===this.blockFrames)this.render();
            const count=Math.min(this.blockFrames-this.position,length-i),start=this.position*2;
            if(right)for(let j=0;j<count;j++){left[i+j]=this.buffer[start+j*2];right[i+j]=this.buffer[start+j*2+1];}
            else for(let j=0;j<count;j++)left[i+j]=this.buffer[start+j*2];
            this.position+=count;i+=count;
          }
          this.next(this.a);this.next(this.b);
        } else for(let i=0;i<length;i++) {
          left[i]=this.a[0]+(this.b[0]-this.a[0])*this.fraction;
          if(right)right[i]=this.a[1]+(this.b[1]-this.a[1])*this.fraction;
          this.fraction+=this.ratio;
          while(this.fraction>=1){this.fraction--;const spare=this.a;this.a=this.b;this.b=spare;this.next(this.b);}
        }
        this.count+=length;if(this.count>=sampleRate/20){this.count%=sampleRate/20;this.publish();}return true;
      }
    }
    registerProcessor('fm1-engine',FM1Processor);
  }

  audioThread(coreRuntime);
})();
