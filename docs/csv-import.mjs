import {parseScores} from './score-data.mjs?v=play-history';

export function parseCSV(text){
  text=text.replace(/^\uFEFF/,'');
  const rows=[];let row=[],field='',quoted=false,afterQuote=false;
  const finishRow=()=>{row.push(field);if(row.some(value=>value.trim()!==''))rows.push(row);row=[];field='';afterQuote=false;if(rows.length>50001)throw Error('CSV 超过 50,000 条成绩。');};
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}else field+=ch;continue;}
    if(afterQuote&&ch!==','&&ch!=='\r'&&ch!=='\n'){if(ch===' '||ch==='\t')continue;throw Error('CSV 引号后的内容无效。');}
    if(ch==='"'){if(field.length)throw Error('CSV 引号位置无效。');quoted=true;}
    else if(ch===','){row.push(field);field='';afterQuote=false;}
    else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;finishRow();}
    else field+=ch;
  }
  if(quoted)throw Error('CSV 存在未闭合的引号。');
  if(field.length||row.length||afterQuote)finishRow();
  if(!rows.length)throw Error('CSV 文件为空。');
  return rows;
}

export function parseLxnsCSV(text,options={}){
  const table=parseCSV(text),headers=table[0].map(h=>h.trim().toLowerCase());
  if(new Set(headers).size!==headers.length)throw Error('CSV 存在重复列名。');
  if(headers.includes('achievements')||headers.includes('dx_score'))throw Error('检测到舞萌 CSV，请选择中二节奏成绩。');
  for(const name of ['id','level_index','score'])if(!headers.includes(name))throw Error(`CSV 缺少 ${name} 列，请使用落雪原始成绩导出文件。`);
  if(table.length===1)throw Error('CSV 中没有成绩，当前数据不会被修改。');
  const rows=table.slice(1).map((cells,index)=>{
    if(cells.length!==headers.length)throw Error(`CSV 第 ${index+2} 条记录的列数不正确。`);
    const cell=name=>{const at=headers.indexOf(name);return at<0?undefined:cells[at].trim();};
    const score=cell('score'),combo=cell('full_combo');
    return {id:cell('id'),level_index:cell('level_index'),
      score:/^\d{1,3}(,\d{3})+$/.test(score)?score.replaceAll(',',''):score,
      ...(headers.includes('song_name')?{song_name:cell('song_name')}:{}),
      ...(headers.includes('play_count')?{play_count:cell('play_count')}:{}),
      clear:cell('clear'),
      full_combo:combo===undefined||combo===''||combo.toLowerCase()==='null'?null:combo};
  });
  return {...parseScores({scores:rows,import_source:'lxns',player_known:false},options),import_format:'csv'};
}

export function parseScoreText(text,{name='',...options}={}){
  text=text.replace(/^\uFEFF/,'');
  if(/\.csv$/i.test(name)||!/^\s*[\[{]/.test(text))return parseLxnsCSV(text,options);
  return parseScores(JSON.parse(text),options);
}

export async function parseScoreFile(file,options={}){
  const bytes=new Uint8Array(await file.arrayBuffer());let text;
  if(bytes[0]===0xff&&bytes[1]===0xfe)text=new TextDecoder('utf-16le',{fatal:true}).decode(bytes);
  else if(bytes[0]===0xfe&&bytes[1]===0xff)text=new TextDecoder('utf-16be',{fatal:true}).decode(bytes);
  else{try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{try{text=new TextDecoder('gb18030',{fatal:true}).decode(bytes);}catch{throw Error('无法识别文件编码，请重新导出 UTF-8 CSV。');}}}
  return parseScoreText(text,{...options,name:file.name});
}
