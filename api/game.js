const {db,json,method,auth,checkBoard,aiMove}=require('./_lib/core');
module.exports=async(req,res)=>{if(!method(req,res,['POST']))return;try{const user=await auth(req);const body=req.body||{};const supa=db();
 if(body.action==='start'){
  const mode=body.mode==='friend'?'friend':'ai';const difficulty=['easy','normal','hard'].includes(body.difficulty)?body.difficulty:'easy';
  const {data,error}=await supa.from('game_sessions').insert({user_id:user.id,game_key:'tictactoe',mode,difficulty}).select('id,board,moves,turn,status,mode,difficulty').single();if(error)throw error;return json(res,201,{session:data});
 }
 if(body.action==='move'){
  const {sessionId,index}=body;if(typeof sessionId!=='string'||!Number.isInteger(index)||index<0||index>8)return json(res,400,{error:'Langkah tidak valid.'});
  const {data:s,error}=await supa.from('game_sessions').select('*').eq('id',sessionId).eq('user_id',user.id).single();if(error||!s)return json(res,404,{error:'Sesi game tidak ditemukan.'});if(s.status!=='active')return json(res,409,{error:'Pertandingan sudah selesai.'});
  let board=s.board;const player=s.mode==='friend'?s.turn:'X';
  if(!Array.isArray(board)||board.length!==9||board[index]!==null||!['X','O'].includes(player))return json(res,400,{error:'Langkah tidak valid.'});
  board=[...board];board[index]=player;let moves=[...(s.moves||[]),{player,index}];let result=checkBoard(board);
  if(!result&&s.mode==='ai'){const ai=aiMove(board,s.difficulty);if(ai!==null){board[ai]='O';moves.push({player:'O',index:ai});result=checkBoard(board);}}
  else if(!result&&s.mode==='friend'){const nextTurn=player==='X'?'O':'X';const next=await supa.from('game_sessions').update({board,moves,turn:nextTurn}).eq('id',s.id).eq('status','active').select('id').single();if(next.error)throw next.error;return json(res,200,{board,turn:nextTurn,finished:false,points:0});}
  if(result){const outcome=result==='draw'?'draw':result==='X'?'win':'loss';let points=0;if(s.mode==='ai'){const {data:cfg}=await supa.from('game_configs').select('config').eq('game_key','tictactoe').single();points=Number(cfg?.config?.[s.difficulty]?.[outcome]||0);}const {error:updateError}=await supa.from('game_sessions').update({board,moves,turn:'X',status:'finished',outcome,points_awarded:points,finished_at:new Date().toISOString()}).eq('id',s.id).eq('status','active');if(updateError)throw updateError;
   {const {data:u}=await supa.from('users').select('total_points,total_wins,total_matches').eq('id',user.id).single();const delta={total_points:Number(u.total_points)+points,total_wins:Number(u.total_wins)+(outcome==='win'?1:0),total_matches:Number(u.total_matches)+1};const {error:ue}=await supa.from('users').update(delta).eq('id',user.id);if(ue)throw ue;if(s.mode==='ai'){const {error:te}=await supa.from('point_transactions').insert({user_id:user.id,game_key:'tictactoe',session_id:s.id,points,outcome});if(te)throw te;}}
   return json(res,200,{board,turn:null,finished:true,outcome,points});
  }
  const {error:updateError}=await supa.from('game_sessions').update({board,moves,turn:'X'}).eq('id',s.id).eq('status','active');if(updateError)throw updateError;return json(res,200,{board,turn:'X',finished:false,points:0});
 }
 return json(res,400,{error:'Action tidak dikenal.'});
 }catch(e){return json(res,e.message==='AUTH_REQUIRED'?401:500,{error:e.message==='AUTH_REQUIRED'?'Silakan login.':'Terjadi kesalahan server.'});}};
