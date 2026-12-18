import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upgradeBranding, initialState, applyAction, liveState, timerRemaining } from '../lib/state.mjs';

test('Draft changes never go on air until explicitly taken', () => {
  let s = applyAction(initialState(), { type:'question.save', data:{ name:'Олена',text:'Перше запитання' } });
  assert.equal(s.live.question,null);
  const id=s.queue[0].id;
  s=applyAction(s,{type:'question.take',data:{id}});
  s=applyAction(s,{type:'question.save',data:{id,name:'Олена',text:'Відредаговано'}});
  assert.equal(s.live.question.text,'Перше запитання');
  assert.equal(s.queue[0].text,'Відредаговано');
  s=applyAction(s,{type:'question.take',data:{id}});
  assert.equal(s.live.question.text,'Відредаговано');
  assert.equal(liveState(s).queue,undefined);
});
test('Timer pauses, resumes and finishes using server deadlines',()=>{
  let s=applyAction(initialState(),{type:'timer.set',data:{seconds:60}},1000);
  s=applyAction(s,{type:'timer.start'},1000);
  assert.equal(timerRemaining(s.live.timer,11000),50000);
  s=applyAction(s,{type:'timer.pause'},11000);
  assert.equal(timerRemaining(s.live.timer,999999),50000);
  s=applyAction(s,{type:'timer.start'},20000);
  assert.equal(s.live.timer.endsAt,70000);
  assert.equal(timerRemaining(s.live.timer,80000),0);
});
test('Invalid and oversized commands leave the state unchanged',()=>{
  const s=initialState();
  for(const action of [
    {type:'timer.set',data:{seconds:-10}},
    {type:'question.save',data:{text:'x'.repeat(601)}},
    {type:'logo.set',data:{asset:'https://evil.test/a.svg',visible:true}},
    {type:'poll.create',data:{question:'?',options:['one']}},
    {type:'not-a-command'}
  ])assert.throws(()=>applyAction(s,action));
  assert.deepEqual(s,initialState());
});
test('Scenes never restart timers, votes or one-shot effects',()=>{
  let s=applyAction(initialState(),{type:'timer.set',data:{seconds:30}});
  s=applyAction(s,{type:'timer.start'});
  s=applyAction(s,{type:'slate.set',data:{visible:true,title:'Початок',countdown:true}});
  s=applyAction(s,{type:'effect.fire',data:{kind:'confetti'}});
  s=applyAction(s,{type:'scene.save',data:{name:'Вступ'}});
  s=applyAction(s,{type:'scene.take',data:{id:s.scenes[0].id}});
  assert.equal(s.live.timer.visible,false);
  assert.equal(s.live.timer.status,'ready');
  assert.equal(s.live.slate.countdown,false);
  assert.equal(s.live.effect.kind,'none');
});
test('Clear all hides graphics but keeps drafts and presets',()=>{
  let s=applyAction(initialState(),{type:'title.take',data:{name:'Ведучий'}});
  s=applyAction(s,{type:'question.save',data:{text:'Запитання'}});
  s=applyAction(s,{type:'live.clear'});
  assert.equal(s.live.title,null);
  assert.equal(s.queue.length,1);
});
test('Manual poll counts are bounded and only active poll receives votes',()=>{
  let s=applyAction(initialState(),{type:'poll.create',data:{question:'Вибір',options:['А','Б']}});
  const poll=s.polls[0], optionId=poll.options[0].id;
  s=applyAction(s,{type:'poll.adjust',data:{optionId,delta:-1}});
  assert.equal(s.polls[0].options[0].votes,0);
  s=applyAction(s,{type:'poll.open'});
  s=applyAction(s,{type:'poll.vote',data:{pollId:poll.id,optionId}});
  assert.equal(s.polls[0].options[0].votes,1);
  s=applyAction(s,{type:'poll.close'});
  assert.throws(()=>applyAction(s,{type:'poll.vote',data:{pollId:poll.id,optionId}}));
});

test('Slate owns its deadline, validates media and preserves the corner timer',()=>{
  let s=applyAction(initialState(),{type:'timer.take',data:{seconds:30}},100);
  const data={visible:true,title:'Початок',countdown:true,seconds:600,background:'youtube',source:'https://youtu.be/abcdefghijk?t=3',loop:true};
  s=applyAction(s,{type:'slate.set',data},500);
  assert.equal(s.live.slate.endsAt,600500);
  assert.equal(s.live.slate.source,'https://www.youtube.com/watch?v=abcdefghijk');
  assert.equal(s.live.timer.endsAt,30100);
  assert.throws(()=>applyAction(s,{type:'slate.set',data:{...data,source:'https://youtube.com.example.org/watch?v=abcdefghijk'}}));
  assert.throws(()=>applyAction(s,{type:'output.set',data:{size:'-1x200'}}));
  s=applyAction(s,{type:'slate.hide'});
  assert.equal(s.live.slate.visible,false);
  assert.equal(s.live.timer.visible,true);
});

test('LazyCue upgrades previous defaults without replacing custom names or captions',()=>{
  const state=initialState();
  assert.equal(state.brand.name,'LazyCue');
  delete state.brandingVersion;
  state.brand.name='CueWeft';
  state.scenes=[{brand:{name:'Overlay Studio'}},{brand:{name:'My podcast'}}];
  state.live.slate.title='CueWeft';
  upgradeBranding(state);
  assert.equal(state.brand.name,'LazyCue');
  assert.deepEqual(state.scenes.map(s=>s.brand.name),['LazyCue','My podcast']);
  assert.equal(state.live.slate.title,'CueWeft');
  state.brand.name='CueWeft';
  assert.equal(upgradeBranding(state).brand.name,'CueWeft');
});

test('LazyCue upgrades Overlazy projects, scenes and default pads once',()=>{
  const state=initialState();
  state.brandingVersion=1;
  state.brand.name='Overlazy';
  state.projects=[{id:'main',name:'Overlazy'},{id:'other',name:'My show'}];
  state.archive={other:{brandingVersion:1,brand:{name:'My show'},scenes:[{brand:{name:'Overlazy'}}]}};
  state.pads=[{type:'slate.set',data:{title:'Overlazy'}},{type:'ticker.set',data:{text:'My text'}},{type:'ticker.set',data:{text:'Overlazy'}}];
  state.live.slate.title='Overlazy';
  upgradeBranding(state);
  assert.equal(state.brand.name,'LazyCue');
  assert.deepEqual(state.projects.map(p=>p.name),['LazyCue','My show']);
  assert.equal(state.archive.other.brand.name,'My show');
  assert.equal(state.archive.other.scenes[0].brand.name,'LazyCue');
  assert.equal(state.pads[0].data.title,'LazyCue');
  assert.equal(state.pads[1].data.text,'My text');
  assert.equal(state.pads[2].data.text,'LazyCue');
  assert.equal(state.live.slate.title,'Overlazy');
  state.brand.name='Overlazy';
  assert.equal(upgradeBranding(state).brand.name,'Overlazy');
});
