// Paper puzzles only. The original message stays in memory in this tab.
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function makeClue(input,mode,shift=3){
  if(typeof input!=='string'||!/[A-Za-z]/.test(input)||input.length>80||
      /[^A-Za-z .,!?'\-]/.test(input)||!['shift','numbers'].includes(mode)||
      !Number.isInteger(shift)||shift<1||shift>25)return null;
  const message=input.trim().replace(/ +/g,' ').toUpperCase();
  const key=Array.from(letters,(_,i)=>mode==='numbers'?String(i+1):letters[(i+shift)%26]);
  const encode=c=>key[letters.indexOf(c)]??(c===' '?'/':c);
  const rows=[];
  for(let i=0;i<message.length;i+=16)rows.push(Array.from(message.slice(i,i+16),encode));
  return {message,mode,shift,key,rows};
}

// Both sheets share one layout. Only generated ASCII glyphs enter the PDF stream.
export function sheetPDF(clue,paper){
  if(!clue||!['A4','Letter'].includes(paper))throw Error('Choose a puzzle and paper size');
  const [w,h]=paper==='Letter'?[612,792]:[595,842];
  function page(answer){
    let stream='';
    function line(x,y,size,s,bold=false){
      const safe=String(s).replace(/[^\x20-\x7e]/g,'').replace(/[\\()]/g,'\\$&');
      stream+='BT /'+(bold?'B':'F')+' '+size+' Tf '+x+' '+(h-y)+' Td ('+safe+') Tj ET\n';
    }
    line(46,52,11,'PAPER ADVENTURE     /     CODE CLUB                       '+(answer?'02   HOST':'01   PLAYER'),true);
    line(46,99,26,answer?'Answer key':'The secret message',true);
    line(46,128,12,answer?'Keep this page separate. Read the solution below.':'Match each code to a letter. Write one letter on each line.');
    line(46,148,12,'A slash marks a space. Copy punctuation. Continue across rows.');
    line(46,192,14,clue.mode==='numbers'?'Number code   /   A1Z26':'Caesar cipher   /   Shift +'+clue.shift,true);
    for(let r=0;r<2;r++){
      line(46,223+r*60,11,'Plain',true);
      line(46,243+r*60,11,'Code');
      for(let i=0;i<13;i++){
        line(106+i*34,223+r*60,13,letters[r*13+i],true);
        line(106+i*34,243+r*60,12,clue.key[r*13+i]);
      }
    }
    line(46,354,14,answer?'Solution':'Decode the clue',true);
    clue.rows.forEach((row,r)=>row.forEach((code,i)=>{
      const x=46+i*31,y=390+r*63;
      line(x,y,14,code,true);
      line(x,y+26,12,answer?clue.message[r*16+i]:'___');
    }));
    line(46,729,10,'paperadventure.app    /    Printable secret message    /    '+paper);
    return stream;
  }
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>',
    ...[7,8].map(n=>'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /Font << /F 5 0 R /B 6 0 R >> >> /Contents '+n+' 0 R >>'),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>','<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
    ...[page(false),page(true)].map(s=>'<< /Length '+s.length+' >>\nstream\n'+s+'endstream')];
  let pdf='%PDF-1.4\n',xref='0000000000 65535 f \n';
  objects.forEach((obj,i)=>{
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
  });
  const start=pdf.length;
  return new TextEncoder().encode(pdf+'xref\n0 9\n'+xref+'trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
}

