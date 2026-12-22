(() => {
  const q=s=>document.querySelector(s);
  const all=s=>[...document.querySelectorAll(s)];
  const kin=document.body.classList.contains('kin');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  const caption=q('h1');
  // Letter outlines use an 18-unit pixel grid, including the clipped corners.
  const letters={
    H:[12,'M0 0h2v8h8V0h2v18h-2v-8H2v8H0z'],
    E:[12,'M0 0h12v2H2v5.6h9v2H2V16h10v2H0z'],
    L:[12,'M0 0h2v16h10v2H0z'],
    O:[14,'M4 0h6v1h2v1h1v2h1v10h-1v2h-1v1h-2v1H4v-1H2v-1H1v-2H0V4h1V2h1V1h2z M4 2v1H3v1H2v10h1v1h1v1h6v-1h1v-1h1V4h-1V3h-1V2z'],
    I:[2,'M0 0h2v18H0z'],
    "'":[2,'M0 0h2v7H0z'],
    M:[16,'M0 0h2v2h1v3h1v2h1v2h1v2h1v2h2v-2h1V9h1V7h1V5h1V2h1V0h2v18h-2V6h-1v3h-1v2h-1v2h-1v2H9v2H7v-2H6v-2H5v-2H4V9H3V6H2v12H0z'],
    A:[14,'M0 18v-5h1v-3h1V7h1V4h1V2h1V0h4v2h1v2h1v3h1v3h1v3h1v5h-2v-4H2v4z M3 12h8V9h-1V6H9V4H8V2H6v2H5v2H4v3H3z'],
    V:[14,'M0 0h2v5h1v3h1v3h1v2h1v2h2v-2h1v-2h1V8h1V5h1V0h2v6h-1v3h-1v3h-1v2h-1v2H9v2H5v-2H4v-2H3v-2H2V9H1V6H0z'],
    T:[14,'M0 0h14v2H8v16H6V2H0z']
  };
  let glyphs='',x=0;
  function block(a,b,w=2,h=2){
    glyphs+='<rect x="'+(x+a)+'" y="'+b+'" width="'+w+'" height="'+h+'"/>';
  }
  for(const ch of caption.getAttribute('aria-label')){
    if(ch===' '){x+=kin?9:5;continue}
    if(ch==='K'){
      block(0,0,2,18);
      for(let i=0;i<10;i++){block(i+1,Math.max(0,9-i));block(i+1,Math.min(16,i+7))}
      x+=14;continue;
    }
    if(ch==='N'){
      block(0,0,2,18);block(10,0,2,18);
      for(let i=0;i<9;i++)block(i+1,2*i,2,Math.min(18-2*i,2.6));
      x+=15;continue;
    }
    const [w,d]=letters[ch];
    glyphs+='<path transform="translate('+x+' 0)" fill-rule="evenodd" d="'+d+'"/>';
    x+=w+(ch==="'"?1.5:3);
  }
  caption.innerHTML='<svg aria-hidden="true" viewBox="0 0 '+(x-3)+' 18.5" preserveAspectRatio="none">'+glyphs+'</svg>';
  const clock=q('#clock');
  function now(){clock.textContent=new Date().toTimeString().slice(0,8)}
  now();setInterval(now,1000);

  const menu=q('#menu'),button=q('#open-menu');
  const showMenu=open=>{menu.hidden=!open;button.setAttribute('aria-expanded',open)};
  button.onclick=()=>showMenu(menu.hidden);
  document.addEventListener('click',e=>{if(!button.contains(e.target))showMenu(false)});
  const pause=q('#pause');
  function setPaused(on){
    paused=on;
    document.body.classList.toggle('paused',paused);
    pause.textContent=paused?'Play animation':'Pause animation';
    document.dispatchEvent(new Event('motionchange'));
  }
  setPaused(paused);
  pause.onclick=()=>setPaused(!paused);
  reduced.addEventListener('change',e=>setPaused(e.matches));
  const anchors={home:0,workspace:1.1,projects:1.1,memory:2.98,experience:2.98,agents:5.03,about:5.03};
  function go(id,instant=false){
    if(!(id in anchors))return;
    const end=q('#home').offsetHeight-q('.stage').offsetHeight;
    window.scrollTo({top:end*anchors[id]/6.25,behavior:instant||paused?'instant':'smooth'});
  }
  all('a[href^="#"]').forEach(a=>a.onclick=e=>{
    e.preventDefault();
    q('dialog[open]')?.close();
    history.pushState(null,'',a.hash);
    go(a.hash.slice(1));
  });
  addEventListener('popstate',()=>go(location.hash.slice(1)||'home'));
  if(location.hash) requestAnimationFrame(()=>go(location.hash.slice(1),true));

  function openDialog(id){
    const d=document.getElementById(id);
    if(!d||d.open)return;
    d.showModal();d.scrollTop=0;
  }
  all('[data-dialog]').forEach(el=>el.onclick=()=>openDialog(el.dataset.dialog));
  all('dialog').forEach(d=>{
    d.querySelector('.close').onclick=()=>d.close();
    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
    });
  });
  all('#ask button[data-dialog]').forEach(b=>b.type='button');
  const query=q('#query');
  const hint=query.placeholder;
  const sample=kin?'Move my meeting with Ana to Friday':'Show me the Windows SOC Lab';
  let typing;
  function suggest(){
    clearInterval(typing);
    query.placeholder=hint;
    if(paused||q('.workspace').inert||query===document.activeElement||query.value)return;
    let cursor=0;
    typing=setInterval(()=>{
      query.placeholder=sample.slice(0,++cursor);
      if(cursor>=sample.length)clearInterval(typing);
    },79);
  }
  new MutationObserver(suggest).observe(q('.workspace'),{attributes:true,attributeFilter:['inert']});
  query.addEventListener('focus',suggest);
  query.addEventListener('blur',suggest);
  document.addEventListener('motionchange',suggest);
  const file=q('#file');
  function respond(answer,links=[]){
    q('#answer').textContent=answer;
    q('#answers').replaceChildren(...links.map(([label,id])=>{
      const b=document.createElement('button');b.textContent=label;
      b.onclick=()=>{q('#reply').close();openDialog(id)};
      return b;
    }));
    openDialog('reply');
  }
  function ask(e){
    e.preventDefault();
    const v=(query.value.trim()||sample).toLowerCase();
    if(kin){
      if(/rewrit/.test(v))return openDialog('rewrite');
      if(/later|task|todo/.test(v))return openDialog('later');
      if(/summar/.test(v))return openDialog('summary');
      if(/move|meeting|ana/.test(v))return respond('Draft for Ana: Could we move our conversation to Friday at 2 pm? Nothing has been sent.',[['Review later','later']]);
      return respond('Try the sample workspace. You can summarize the day, rewrite a message, or review pending tasks.',[['Summarize','summary'],['Rewrite','rewrite'],['Later','later']]);
    }
    if(/contact|email|connect|hire|job|available|reach/.test(v))return openDialog('contact');
    if(/degree|college|stud|educat/.test(v))return openDialog('education');
    if(/certif|credential|training|tryhackme/.test(v))return openDialog('credentials');
    if(/skill|tool|language|stack/.test(v))return openDialog('skills');
    if(/sentinel|siem|triage/.test(v))return openDialog('sentinel');
    if(/windows|logon|wazuh|soc lab/.test(v))return openDialog('windows');
    if(/machine|ml|shap|intrusion|packet/.test(v))return openDialog('inference');
    if(/intern|experience|work history/.test(v))return respond('As a Cyber Security Intern at SkillFied Mentor, I monitored security events, reviewed logs and analyzed phishing emails.',[['Tools','skills'],['Contact','contact']]);
    respond('I’m Navaneeth K., a cybersecurity analyst in Kurnool. Explore my projects below or ask about my internship, education, tools or contact details.',[['SentinelAI','sentinel'],['Windows SOC Lab','windows'],['ML detection','inference']]);
  }
  q('#ask').onsubmit=ask;
  all('[data-action]').forEach(el=>{
    if(el.closest('#ask'))el.type='button';
    el.onclick=()=>{
      switch(el.dataset.action){
        case 'upload':file.click();break;
        case 'profile':location.assign('https://github.com/atreus693');break;
        case 'clear':query.value='';file.value='';q('#forget').close();respond('The draft has been cleared.');break;
        case 'demo':el.textContent='Preview complete';el.disabled=true;q('#waitlist p').textContent='You’ve reached the end of the preview. No information was submitted.';break;
        case 'export':{
          const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({demo:true,draft:query.value,remembered:q('#metric').textContent},null,2)],{type:'application/json'}));
          a.download='kin-preview.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);break;
        }
      }
    }
  });
  file.onchange=()=>{if(file.files.length){query.value=file.files[0].name;respond('Selected locally: '+query.value+'. No data is uploaded in the preview.')}};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape')showMenu(false);
    if(e.target.matches('input, textarea')||q('dialog[open]'))return;
    const mod=e.metaKey||e.ctrlKey,key=e.key.toLowerCase();
    if(mod&&key==='k'){e.preventDefault();go('workspace',true);setTimeout(()=>query.focus({preventScroll:true}),150);return}
    if(!kin)return;
    const action=mod?({s:'summary',r:'rewrite',e:'export',backspace:'forget'})[key]:key==='l'?'later':null;
    if(action){e.preventDefault();if(action==='export')q('[data-action="export"]').click();else openDialog(action)}
  });
  const segments=all('.seg button');
  segments.forEach((b,i)=>b.onclick=()=>{
    const values=[[18,12,36,56,28,66,44],[48,63,33,25,70,56,64],[35,44,61,74,52,83,90]][i];
    segments.forEach(item=>item.setAttribute('aria-pressed',item===b));
    all('.memory .bars3 i').forEach((bar,k)=>{bar.style.setProperty('--v',values[k]+'%');bar.title=String(values[k])});
    all('.memory .ticks3 span').forEach((label,k)=>label.textContent=[['6 AM','8 AM','10 AM','12 PM','2 PM','4 PM','NOW'],['Thu','Fri','Sat','Sun','Mon','Tue','NOW'],['1','5','10','15','20','25','NOW']][i][k]);
    q('#metric').textContent=['128 moments kept · 17 forgotten on request','1,204 moments kept · 312 forgotten on request','4,180 moments kept · 854 forgotten on request'][i];
  });
  if(!kin){
    const messages=[
      ['First failure · Event 4625','The server recorded an incorrect password during a network login.'],
      ['Second failure · Event 4625','The same account tried again from the same source five seconds later.'],
      ['Third failure · Event 4625','Three attempts remained below the four-event threshold.'],
      ['Alert triggered · Event 4625','The fourth failure in 15 seconds triggered Wazuh rule 100412.'],
      ['Successful login · Event 4624','Eight seconds later the same account opened a session. That session became the starting point for the investigation.']
    ];
    const choices=all('.events button');
    choices.forEach((b,i)=>b.onclick=()=>{
      choices.forEach(el=>el.setAttribute('aria-pressed',el===b));
      q('#event-name').textContent=messages[i][0];q('#event-info').textContent=messages[i][1];
    });
  }
})();
