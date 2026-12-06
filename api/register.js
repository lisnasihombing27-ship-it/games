const { db, json, method, bcrypt, makeToken, cleanUsername } = require('./_lib/core');
module.exports = async (req,res) => {
  if (!method(req,res,['POST'])) return;
  try {
    const { username, password } = req.body || {};
    if (!cleanUsername(username)) return json(res,400,{error:'Username harus 3–20 karakter, hanya huruf, angka, dan underscore.'});
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) return json(res,400,{error:'Password wajib 8–72 karakter.'});
    const supa=db();
    const password_hash=await bcrypt.hash(password,12);
    const {data,error}=await supa.from('users').insert({username:username.toLowerCase(),password_hash}).select('id,username,total_points,total_wins,total_matches,created_at').single();
    if(error) return json(res,error.code==='23505'?409:500,{error:error.code==='23505'?'Username sudah digunakan.':'Gagal membuat akun.'});
    const token=await makeToken(data);
    return json(res,201,{token,user:data});
  } catch(e) { return json(res,500,{error:e.message||'Server error.'}); }
};
