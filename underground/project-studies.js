(() => {
  const media = file => 'media/' + file;
  const phone = '(max-width: 600px)';
  const studies = {
    cirs: {
      intro:'I worked with the CIRS team to redesign and develop the school’s admissions pages. We made it easier for families on their phones to start an application, understand the admissions process and contact the school office.',
      label:'School website'
    },
    community: {
      intro:'I started by helping prepare and distribute meals. The organisers wanted to reach more people online. Since 2023 I’ve volunteered as Social Media & Technology Head, working on the website and digital storytelling. These are the English and Tamil openings from the website preview.',
      label:'Volunteer work'
    },
    accuflow: {
      intro:'This six-page prototype starts with an acupressure kit. From the homepage, “Try the guide” opens a conversational interface for pressure-point information.',
      label:'Product & interaction prototype'
    },
    airkart: {
      intro:'Long waits for things we needed at home gave our student competition team an idea. I worked on the website and 3D model. The harder question was when a delivery should leave.',
      label:'Student competition concept'
    }
  };
  const pageSets = {
    admissions:{
      alt:'CIRS Admissions Guide with its registered portal and application process links.',
      desktop:media('cirs-admissions.webp'),mobile:'assets/project-studies/cirs-admissions-phone.webp',
      caption:'Admissions Guide',note:'Families can open the registered portal or read how to apply.',
      detail:[[.27,.78],[.47,.61]]
    },
    school:{
      alt:'CIRS homepage with its school building and the line Rooted in Values, Ready for the World.',
      desktop:media('cirs-home-desktop.webp'),mobile:media('cirs-home-mobile.webp'),
      caption:'School homepage',note:'The campus photograph introduces the school before a family looks for a particular department.',
      detail:[[.25,.69],[.43,.58]]
    },
    en:{
      alt:'English About page headed About the Dharmasalai on the Vallalar website preview.',
      desktop:media('vallalar-language-en-desktop.webp'),mobile:media('vallalar-language-en-mobile.webp'),
      caption:'About the Dharmasalai',note:'English About page',detail:[[.24,.64],[.40,.59]]
    },
    ta:{
      alt:'Tamil About page headed தருமசாலை பற்றி on the Vallalar website preview.',
      desktop:media('vallalar-language-ta-desktop.webp'),mobile:media('vallalar-language-ta-mobile.webp'),
      caption:'தருமசாலை பற்றி',note:'Tamil About page',detail:[[.26,.66],[.43,.63]],lang:'ta'
    },
    kit:{
      alt:'AcuFlow product homepage with the starter kit and the Try the guide link.',
      desktop:media('atlas-accuflow-home-desktop.webp'),mobile:media('atlas-accuflow-home-mobile.webp'),
      caption:'Product homepage',note:'From the product introduction, visitors can explore the kit or open the guide.',
      detail:[[.29,.71],[.50,.68]]
    },
    guide:{
      alt:'Opening AcuFlow guide interface with suggested questions and a blank message field.',
      desktop:media('accuflow-prototype-desktop.webp'),mobile:media('accuflow-prototype-mobile.webp'),
      caption:'Guide interface',note:'The opening chat presents suggested questions and a message field.',
      detail:[[.40,.81],[.47,.80]]
    }
  };
  function el(tag,className,text){
    const item=document.createElement(tag);
    if(className)item.className=className;
    if(text)item.textContent=text;
    return item;
  }
  function action(text,href){
    const a=el('a','study-link',text);
    a.href=href;
    if(/^https?:/.test(href)){a.target='_blank';a.rel='noopener noreferrer';}
    const arrow=el('span',null,'↗');arrow.setAttribute('aria-hidden','true');a.append(arrow);
    return a;
  }
  function controls(caption,items,selected,onSelect){
    const group=el('fieldset','study-switch'),legend=el('legend','study-control-label',caption);
    group.append(legend);
    const buttons=[];
    for(const [id,label,lang] of items){
      const b=el('button',null,label);b.type='button';if(lang)b.lang=lang;b.setAttribute('aria-pressed',String(id===selected));
      b.addEventListener('click',()=>{
        if(b.getAttribute('aria-pressed')==='true')return;
        for(const button of buttons)button.setAttribute('aria-pressed',String(button===b));
        onSelect(id);
      });
      buttons.push(b);group.append(b);
    }
    return group;
  }

  function screenViewer(study,id){
    const frame=el('div','study-inspector'),toolbar=el('div','study-toolbar'),viewport=el('div','study-viewport'),picture=el('picture'),img=el('img'),mobile=el('source');
    const captions=el('div','study-caption'),name=el('strong'),desc=el('span'),zoom=el('button','study-zoom','Inspect detail');
    const mediaQuery=matchMedia(phone);
    let pageKey=id==='cirs'?'admissions':id==='community'?'en':'kit',device=id==='cirs'?(mediaQuery.matches?'phone':'desktop'):'auto',zoomed=false;
    img.decoding='async';
    mobile.media=phone;picture.append(mobile,img);
    viewport.tabIndex=0;viewport.setAttribute('role','region');
    zoom.type='button';zoom.setAttribute('aria-pressed','false');
    captions.setAttribute('aria-live','polite');captions.setAttribute('aria-atomic','true');captions.append(name,desc);
    const deviceIsPhone=()=>device==='phone'||(device==='auto'&&mediaQuery.matches);
    function centerDetail(){
      if(!zoomed||!img.complete||!img.naturalWidth)return;
      const anchor=pageSets[pageKey].detail[Number(deviceIsPhone())];
      viewport.scrollLeft=Math.max(0,img.clientWidth*anchor[0]-viewport.clientWidth*.5);
      viewport.scrollTop=Math.max(0,img.clientHeight*anchor[1]-viewport.clientHeight*.5);
    }
    function changeZoom(next,focus=false){
      zoomed=next;
      frame.classList.toggle('study-zoomed',next);
      zoom.setAttribute('aria-pressed',String(next));zoom.textContent=next?'Fit whole screen':'Inspect detail';
      if(next){requestAnimationFrame(centerDetail);if(focus)viewport.focus({preventScroll:true});}
      else {viewport.scrollTop=0;viewport.scrollLeft=0;}
    }
    function show(){
      const s=pageSets[pageKey];
      changeZoom(false);
      frame.dataset.device=device;
      viewport.setAttribute('aria-label',s.caption+' screenshot. Inspect detail to pan the original image.');
      if(device==='auto'){
        mobile.srcset=s.mobile;
        if(!picture.contains(mobile))picture.prepend(mobile);
        img.src=s.desktop;
      }else{
        mobile.remove();img.src=deviceIsPhone()?s.mobile:s.desktop;
      }
      img.alt=s.alt;name.textContent=s.caption;name.lang=s.lang||'en';desc.textContent=s.note;
      frame.dataset.screen=pageKey;
    }
    img.addEventListener('load',centerDetail);
    viewport.addEventListener('keydown',event=>{
      if(zoomed&&event.key==='Escape'){event.preventDefault();event.stopPropagation();changeZoom(false);zoom.focus({preventScroll:true});}
    });
    zoom.addEventListener('click',()=>changeZoom(!zoomed,true));
    if(id==='cirs'){
      toolbar.append(controls('Page',[['admissions','Admissions'],['school','Homepage']],pageKey,key=>{pageKey=key;show();}));
      toolbar.append(controls('Viewport',[['desktop','Desktop'],['phone','Phone']],device,key=>{device=key;show();}));
    }else if(id==='community'){
      toolbar.append(controls('Page language',[['en','English','en'],['ta','தமிழ்','ta']],pageKey,key=>{pageKey=key;show();}));
    }else{
      toolbar.append(controls('Product flow',[['kit','Homepage'],['guide','Try the guide']],pageKey,key=>{pageKey=key;show();}));
    }
    const bottom=el('div','study-view-footer');bottom.append(captions,zoom);
    viewport.append(picture);frame.append(toolbar,viewport,bottom);study.append(frame);show();
  }

  function airkart(study){
    const board=el('div','study-dispatch'),heading=el('h3',null,'When does it leave?');
    const brief=el('p','study-dispatch-brief','Imagine two orders on the same route. The first is ready before the second.');
    const visual=el('ol','study-journeys'),result=el('p','study-dispatch-result');
    result.setAttribute('role','status');
    const first=el('li'),second=el('li');
    function stop(row,label){
      const when=el('span','study-moment',label),symbol=el('strong','study-parcel'),desc=el('p','study-decision');
      symbol.setAttribute('aria-hidden','true');row.append(when,symbol,desc);return [symbol,desc];
    }
    const [a,firstCopy]=stop(first,'First order ready'),[b,secondCopy]=stop(second,'Second order ready');
    function dispatch(mode){
      board.dataset.mode=mode;
      const grouped=mode==='batch';
      a.textContent=grouped?'A':'A →';b.textContent=grouped?'A + B →':'B →';
      firstCopy.textContent=grouped?'Hold order A.':'Send order A.';
      secondCopy.textContent=grouped?'Send A and B together.':'Send order B.';
      result.textContent=grouped?'The first order waits. With both on board, they can share the cost of one trip.':'Each order leaves as soon as it is ready. Each takes a separate trip.';
    }
    visual.append(first,second);
    board.append(heading,brief,controls('Dispatch choice',[['now','Dispatch now'],['batch','Wait and batch']],'now',dispatch),visual,result);
    dispatch('now');study.append(board);
    study.append(el('p','study-footnote','This comparison illustrates the competition idea. Timing and cost would need to be tested on a real route.'));
  }

  function links(study,id,workCase){
    const list=el('div','study-links');
    for(const [label,href] of workCase?.links||[]){
      if(id==='cirs'&&href==='#cirs-website-launch')continue;
      list.append(action(label,href));
    }
    if(id==='community')list.append(action('Open the Tamil page','https://vallalar-sathya-dharmasalai.vercel.app/ta/about/'));
    if(id==='accuflow')list.append(action('Open the guide interface','https://accuflow-premium-ai.netlify.app/try'));
    if(list.childElementCount)study.append(list);
    if(id==='cirs'){
      const filmLink=workCase?.links?.find(([,href])=>href==='#cirs-website-launch');
      if(!filmLink)return;
      const film=el('a','study-film');film.href=filmLink[1];film.dataset.filmPlay='';
      const img=el('img');img.src='assets/cirs-pool-small.webp';img.alt='A swimmer reaches above the water between lane ropes in the CIRS website launch film.';img.loading='lazy';
      const words=el('span');words.append(el('small',null,'Launch film · 38 seconds'),el('strong',null,filmLink[0]+' ↗'));
      film.append(img,words);study.append(film);
    }
  }
  function mount(content,id,workCase){
    if(!Object.hasOwn(studies,id))return false;
    const spec=studies[id];
    const study=el('article','project-study');study.dataset.study=id;study.setAttribute('aria-label',spec.label+' case study');
    study.append(el('p','study-intro',spec.intro));
    if(id==='airkart')airkart(study);else screenViewer(study,id);
    links(study,id,workCase);
    content.append(study);
    return true;
  }
  window.APStudies={mount};
})();
