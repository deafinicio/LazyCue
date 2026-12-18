import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter,once} from 'node:events';
import {nearby,announce} from '../lib/lan.mjs';
import {Switcher} from '../lib/atem.mjs';
import {applyAction,initialState} from '../lib/state.mjs';
import dgram from 'node:dgram';

test('Subnet login ignores unrelated networks',()=>{
 const lan={wifi:[{address:'192.168.0.104',netmask:'255.255.255.0'}]};
 assert(nearby('192.168.0.100',lan));
 for(const ip of ['192.168.20.100','8.8.8.8','::1'])assert(!nearby(ip,lan));
});
test('Discovery returns only nonce, port and mode',async t=>{
 const close=announce(3789,true),client=dgram.createSocket('udp4');
 t.after(()=>{close();client.close()});
 const nonce='a'.repeat(32);
 for(const prefix of ['LAZYCUE','OVERLAZY']){
   const answer=once(client,'message',{signal:AbortSignal.timeout(3000)});
   client.send(prefix+'_FIND '+nonce,49315,'127.0.0.1');
   assert.equal(String((await answer)[0]),prefix+' '+nonce+' 3789 open');
 }
});
test('ATEM M/E 1 tracks feedback, routes commands and rejects invalid inputs',async()=>{
 const calls=[],d=new EventEmitter();
 d.state={video:{mixEffects:[{programInput:1,previewInput:2}]},inputs:{1:{inputId:1,meAvailability:1,longName:'Cam'}}};
 d.connect=()=>d.emit('connected');d.destroy=()=>{};
 for(const method of ['changePreviewInput','changeProgramInput','cut','autoTransition'])d[method]=(...args)=>calls.push([method,...args]);
 const a=new Switcher(async()=>d);
 await assert.rejects(a.connect('example.org'));
 await a.connect('192.168.0.22');assert.equal(a.read().program,1);
 for(const action of ['preview','program','cut','auto'])await a.run({action,input:1});
 assert.deepEqual(calls,[['changePreviewInput',1,0],['changeProgramInput',1,0],['cut',0],['autoTransition',0]]);
 await assert.rejects(a.run({action:'program',input:9}));
 d.emit('disconnected');await assert.rejects(a.run({action:'cut'}));await a.close();
});
test('Project switch isolates saved buttons, polls and queue, never takes a layer',()=>{
 let s=initialState();const act=(type,data={})=>s=applyAction(s,{type,data});
 act('question.save',{text:'Hello'});
 const pad={type:'question.take',index:4,to:0,label:'Q',key:'F8',midi:'',color:'#cccccc',data:{id:s.queue[0].id}};
 act('deck.save',pad);act('deck.remove',{index:1});assert.equal(s.pads.length,11);
 act('deck.fire',{index:0});assert.equal(s.live.question.text,'Hello');
 act('poll.create',{question:'?',options:['A','B']});act('poll.open');
 const old=s.activePollId;
 act('project.copy',{name:'Copy'});assert.notEqual(s.activePollId,old);assert.equal(s.live.question,null);
 const clone=s.projectId;act('project.new',{name:'Fresh'});assert.equal(s.queue.length,0);
 act('project.load',{id:'main'});assert.equal(s.pads[0].key,'F8');assert.equal(s.live.question,null);
 assert.equal(s.polls[0].status,'closed');act('project.delete',{id:clone});assert.equal(s.archive[clone],undefined);
 assert.throws(()=>act('project.delete',{id:'main'}));
});
import './lan-host.mjs';
