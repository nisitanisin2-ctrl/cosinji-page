// 最初に入っている割り当て。d＝曜日（0が日曜）、w＝第何週、over＝日ごとの変更、sample＝仮のデータの印
const ALL=[1,2,3,4,5];
const GOMI_DATA={start:'2026-10',months:12,sample:true,
  kinds:[
    {id:'moyasu',name:'燃やすごみ',short:'燃',color:'#c62f2b'},
    {id:'pura',name:'プラスチック',short:'プラ',color:'#a85a00'},
    {id:'moyasanai',name:'燃やさないごみ',short:'不燃',color:'#4a5568'},
    {id:'kanbin',name:'かん・びん',short:'缶',color:'#1660b8'},
    {id:'pet',name:'ペットボトル',short:'ペ',color:'#0b7285'},
    {id:'koshi',name:'古紙',short:'紙',color:'#6b3fa0'}],
  closed:[{from:'2026-12-31',to:'2027-01-03',name:'年末年始'}],
  areas:[{id:'02',name:'02地区',over:{},notes:{},rules:{
    moyasu:{d:[1,4],w:ALL},pura:{d:[3],w:ALL},moyasanai:{d:[5],w:[1]},kanbin:{d:[5],w:[2,4]},pet:{d:[5],w:[3]},koshi:{d:[2],w:[2]}}}]};
