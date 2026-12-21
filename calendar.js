(function(root){
'use strict';
const escapeText=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function fold(line){let result='',part='',bytes=0;for(const c of line){const n=new TextEncoder().encode(c).length;if(bytes+n>75){result+=part+'\r\n';part=' ';bytes=1;}part+=c;bytes+=n;}return result+part;}
function create({title,date,time,duration=60,minutes=30,location='',description='',uid,now=new Date()}){
 if(!/^2027-01-0[5-8]$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!title?.trim())throw Error('Проверьте дату, время и название.');
 if(!Number.isInteger(minutes)||minutes<0||minutes>10080)throw Error('Проверьте время напоминания.');
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const local=date.replace(/-/g,'')+'T'+time.replace(':','')+'00';
 const end=new Date(date+'T'+time+':00Z');end.setUTCMinutes(end.getUTCMinutes()+Math.max(5,Math.min(1440,duration)));
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pskov Winter Guide//Calendar 1.0//RU','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Рождество в Пскове','X-WR-TIMEZONE:Europe/Moscow','BEGIN:VTIMEZONE','TZID:Europe/Moscow','X-LIC-LOCATION:Europe/Moscow','BEGIN:STANDARD','DTSTART:20141026T020000','TZOFFSETFROM:+0300','TZOFFSETTO:+0300','TZNAME:MSK','END:STANDARD','END:VTIMEZONE','BEGIN:VEVENT','UID:'+escapeText(uid||('pskov-'+Date.now()+'@local.calendar')),'DTSTAMP:'+stamp(now),'DTSTART;TZID=Europe/Moscow:'+local,'DTEND;TZID=Europe/Moscow:'+stamp(end).replace(/Z$/,''),'SUMMARY:'+escapeText(title),'LOCATION:'+escapeText(location),'DESCRIPTION:'+escapeText(description+'\nВсе часы — московские (UTC+3). Время из личного плана не является подтверждением брони.'),'STATUS:TENTATIVE','BEGIN:VALARM','TRIGGER:-PT'+minutes+'M','ACTION:DISPLAY','DESCRIPTION:'+escapeText(title),'END:VALARM','END:VEVENT','END:VCALENDAR'];
 return lines.map(fold).join('\r\n')+'\r\n';
}
const api={create,escapeText,fold};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PskovCalendar=api;
})(typeof window!=='undefined'?window:globalThis);
