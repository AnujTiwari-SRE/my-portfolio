/* --- Calendar — macOS style (user, 2026-12-03 IST) --- */
function openCalendar(){
  const win=openWindow('calendar','Calendar','');
  const b=win.querySelector('.win-body');
  const today=istTodayParts(); let y=today.y, m=today.m, sel={y:today.y,m:today.m,d:today.d}, view='month';
  b.innerHTML='<div class="macal">'
    +'<aside class="macal-side"><p class="macal-side-h">Calendars</p>'
    +'<p class="macal-cal"><i style="--dot:#FF3B30"></i> Home</p>'
    +'<p class="macal-cal"><i style="--dot:#0A84FF"></i> Work</p>'
    +'<p class="macal-cal"><i style="--dot:#30D158"></i> Birthdays</p>'
    +'<p class="macal-side-h">Today</p>'
    +'<p class="macal-big">'+today.d+'</p>'
    +'<p class="macal-todayline">'+new Date(Date.UTC(today.y,today.m,today.d)).toLocaleDateString('en-IN',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})+'</p>'
    +'<p class="muted">No events scheduled — this calendar has no events stored.</p></aside>'
    +'<div class="macal-main"><div class="macal-bar">'
    +'<button class="btn small" id="mc-prev" aria-label="Previous month">‹</button>'
    +'<button class="btn small" id="mc-next" aria-label="Next month">›</button>'
    +'<b id="mc-title"></b>'
    +'<button class="btn small ghost" id="mc-today">Today</button>'
    +'<span class="macal-views"><button data-v="month" class="on">Month</button><button data-v="week">Week</button></span>'
    +'</div><div id="mc-grid"></div><div class="macal-detail" id="mc-detail"></div></div></div>';
  const renderDetail=()=>{
    const dt=new Date(Date.UTC(sel.y,sel.m,sel.d));
    const label=dt.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
    const isToday=(sel.y===today.y&&sel.m===today.m&&sel.d===today.d);
    b.querySelector('#mc-detail').innerHTML='<b>'+label+(isToday?' · Today':'')+'</b><span class="muted">No events</span><span class="muted" id="mc-clock"></span>';
  };
  const render=()=>{
    b.querySelector('#mc-title').textContent=new Date(Date.UTC(y,m,1)).toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
    const grid=b.querySelector('#mc-grid');
    let html='<div class="macal-weekhead">'+['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d=>'<span>'+d+'</span>').join('')+'</div>';
    if(view==='month'){
      const first=new Date(Date.UTC(y,m,1)).getUTCDay();
      const days=new Date(Date.UTC(y,m+1,0)).getUTCDate();
      const prevDays=new Date(Date.UTC(y,m,0)).getUTCDate();
      html+='<div class="macal-month">';
      for(let i=0;i<42;i++){
        const dnum=i-first+1; let d, mm=m, yy=y, other=false;
        if(dnum<1){ d=prevDays+dnum; mm=m-1; if(mm<0){ mm=11; yy--; } other=true; }
        else if(dnum>days){ d=dnum-days; mm=m+1; if(mm>11){ mm=0; yy++; } other=true; }
        else d=dnum;
        const isToday=(yy===today.y&&mm===today.m&&d===today.d);
        const isSel=(yy===sel.y&&mm===sel.m&&d===sel.d);
        html+='<button class="macal-cell'+(other?' other':'')+(isSel?' sel':'')+'" data-y="'+yy+'" data-m="'+mm+'" data-d="'+d+'"><span class="macal-num'+(isToday?' today':'')+'">'+d+'</span></button>';
      }
      html+='</div>';
    } else {
      const selDate=new Date(Date.UTC(sel.y,sel.m,sel.d));
      const start=new Date(selDate); start.setUTCDate(selDate.getUTCDate()-selDate.getUTCDay());
      html+='<div class="macal-week">';
      for(let i=0;i<7;i++){
        const dt=new Date(start); dt.setUTCDate(start.getUTCDate()+i);
        const yy=dt.getUTCFullYear(), mm=dt.getUTCMonth(), d=dt.getUTCDate();
        const isToday=(yy===today.y&&mm===today.m&&d===today.d);
        const isSel=(yy===sel.y&&mm===sel.m&&d===sel.d);
        html+='<button class="macal-cell week'+(isSel?' sel':'')+'" data-y="'+yy+'" data-m="'+mm+'" data-d="'+d+'"><span class="macal-wday">'+['SUN','MON','TUE','WED','THU','FRI','SAT'][i]+'</span><span class="macal-num big'+(isToday?' today':'')+'">'+d+'</span></button>';
      }
      html+='</div>';
    }
    grid.innerHTML=html;
    grid.querySelectorAll('.macal-cell').forEach(c=>c.onclick=()=>{
      sel={y:+c.dataset.y, m:+c.dataset.m, d:+c.dataset.d};
      y=sel.y; m=sel.m; render();
    });
    renderDetail();
  };
  const tickClock=()=>{ const c=b.querySelector('#mc-clock'); if(c) c.textContent='Now (IST): '+new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true}); };
  const shiftWeek=n=>{ const dt=new Date(Date.UTC(sel.y,sel.m,sel.d+n)); sel={y:dt.getUTCFullYear(),m:dt.getUTCMonth(),d:dt.getUTCDate()}; y=sel.y; m=sel.m; };
  b.querySelector('#mc-prev').onclick=()=>{ if(view==='month'){ m--; if(m<0){ m=11; y--; } } else shiftWeek(-7); render(); };
  b.querySelector('#mc-next').onclick=()=>{ if(view==='month'){ m++; if(m>11){ m=0; y++; } } else shiftWeek(7); render(); };
  b.querySelector('#mc-today').onclick=()=>{ y=today.y; m=today.m; sel={y:today.y,m:today.m,d:today.d}; render(); };
  b.querySelectorAll('.macal-views button').forEach(x=>x.onclick=()=>{ b.querySelectorAll('.macal-views button').forEach(z=>z.classList.toggle('on', z===x)); view=x.dataset.v; render(); });
  render(); tickClock();
  const iv=setInterval(()=>{ if(!document.contains(b)){ clearInterval(iv); return; } tickClock(); },1000);
}
