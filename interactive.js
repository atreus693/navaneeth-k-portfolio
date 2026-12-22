(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const text=(id,value)=>{byId(id).textContent=value};
  const copy=byId('copy-email');
  let notice;
  copy.addEventListener('click',async()=>{
    const address=byId('email');
    clearTimeout(notice);
    try{
      await navigator.clipboard.writeText(address.textContent.trim());
      copy.querySelector('use').setAttribute('href','#done');
      text('copy-status','Email copied');
    }catch{
      const range=document.createRange();
      range.selectNodeContents(address);
      const selection=window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      text('copy-status','Address selected. Use Copy to save it.');
    }
    notice=setTimeout(()=>{
      copy.querySelector('use').setAttribute('href','#copy');
      text('copy-status','');
    },3000);
  });

  // These examples are fictional. Decisions stay in this browser tab.
  const alerts=[
    {name:'Sign-in', title:'New admin session',detail:'A new device signed in to an administrator account. The account owner says they were offline.',expected:'review',why:'The owner denies the sign-in. An analyst needs to verify who used the account and review the session.'},
    {name:'Transfer',title:'Large overnight transfer',detail:'A backup job moved 8 GB to the approved archive. The time, destination, and size match the scheduled job.',expected:'close',why:'The transfer matches the documented backup. Record the job details and close this alert.'},
    {name:'Access',title:'Unexpected access change',detail:'A temporary account gained access to payroll files after its contract ended. There is no matching access request.',expected:'review',why:'The access has no documented approval and the contract has ended. Ask the system owner to verify the change.'}
  ];
  const answers=new Map();
  const queue=byId('queue');
  const evidence=byId('evidence');
  const decisionButtons=[...byId('verdict').children];
  let current=0;
  const tabs=alerts.map(({name},i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>showAlert(i);
    queue.append(button);
    return button;
  });
  function showAlert(i){
    current=i;
    const item=alerts[i],answer=answers.get(i);
    tabs.forEach((tab,k)=>{
      tab.setAttribute('aria-pressed',i===k);
      tab.classList.toggle('answered',answers.has(k));
      tab.setAttribute('aria-label',alerts[k].name+(answers.has(k)?', reviewed':''));
    });
    const title=document.createElement('h4'),detail=document.createElement('p');
    title.textContent=item.title;
    detail.textContent=item.detail;
    evidence.replaceChildren(title,detail);
    decisionButtons.forEach(b=>b.setAttribute('aria-pressed',answer===b.dataset.action));
    const match=item.expected===answer;
    text('feedback',answer? (match?'Good call. ':'Take another look. ')+item.why:'');
    byId('feedback').classList.toggle('correct',match);
    const correct=alerts.filter((a,k)=>answers.get(k)===a.expected).length;
    text('counter',answers.size===alerts.length?correct+' of 3 decisions correct':answers.size+' of 3 reviewed');
  }
  decisionButtons.forEach(b=>b.onclick=()=>{
    answers.set(current,b.dataset.action);
    showAlert(current);
  });
  byId('clear-alerts').onclick=()=>{answers.clear();showAlert(0)};
  showAlert(0);

  const replay=byId('replay');
  const events=[...document.querySelectorAll('.events button')];
  let timer=null,playing=false,step=0;
  function stopReplay(){
    playing=false;
    clearTimeout(timer);
    replay.querySelector('span').textContent='Replay';
    replay.querySelector('use').setAttribute('href','#play');
  }
  function advance(){
    if(!playing)return;
    events[step].click();
    if(++step===events.length){stopReplay();return;}
    timer=setTimeout(advance,step===4?2600:1850);
  }
  replay.addEventListener('click',()=>{
    if(playing){stopReplay();return;}
    step=0;playing=true;
    replay.querySelector('span').textContent='Stop';
    replay.querySelector('use').setAttribute('href','#pause');
    advance();
  });
  events.forEach(button=>button.addEventListener('click',e=>{if(e.isTrusted)stopReplay()}));
  byId('windows').addEventListener('close',stopReplay);
  document.addEventListener('motionchange',stopReplay);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopReplay()});

  // Score and ground-truth label for each example. These are not model benchmarks.
  const flows=[[12,0],[23,0],[46,1],[18,0],[82,1],[56,0],[74,1],[41,0],[33,0],[94,1],[65,0],[51,1],[27,0],[37,0],[71,1],[9,0],[87,1],[48,0],[28,0],[77,1]];
  const range=byId('sensitivity');
  const bars=flows.map(([score,attack])=>{
    const bar=document.createElement('i');
    bar.className=attack?'suspicious':'benign';
    bar.style.height=score+'%';
    bar.title=(attack?'Suspicious':'Benign')+' · '+score+'%';
    document.querySelector('.bars').append(bar);
    return bar;
  });
  function update(){
    let detected=0,extra=0,missed=0;
    const threshold=Number(range.value);
    flows.forEach(([score,attack],i)=>{
      const flagged=score>=threshold;
      bars[i].classList.toggle('flagged',flagged);
      if(flagged){if(attack)detected++;else extra++;}
      else if(attack)missed++;
    });
    text('percent',threshold+'%');
    range.setAttribute('aria-valuetext',threshold+' percent');
    byId('cutoff').style.bottom=threshold+'%';
    text('detected',detected);text('faults',extra);text('misses',missed);
    text('alert-count',(detected+extra)+' of '+flows.length+' flows flagged');
  }
  range.oninput=update;
  const chart=document.querySelector('.bars');
  function setFromHeight(e){
    const box=chart.getBoundingClientRect();
    range.value=Math.round(100*(box.bottom-e.clientY)/box.height);
    update();
  }
  chart.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    chart.setPointerCapture(e.pointerId);
    setFromHeight(e);
  };
  chart.onpointermove=e=>{
    if(chart.hasPointerCapture(e.pointerId))setFromHeight(e);
  };
  byId('reset-range').onclick=()=>{range.value='60';update()};
  update();
})();
