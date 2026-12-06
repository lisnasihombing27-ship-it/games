const { db, json, method, bcrypt, makeToken } = require('./_lib/core');
module.exports = async (req,res) => {
  if (!method(req,res,['POST'])) return;
  try {
    const {username,password}=req.body||{};
    if(typeof username!=='string'||typeof password!=='string') return json(res,400,{error:'Username dan password wajib diisi.'});
    const {data,error}=await db().from('users').select('*').eq('username',username.toLowerCase()).maybeSingle();
    if(error||!data||!(await bcrypt.compare(password,data.password_hash))) return json(res,401,{error:'Username atau password salah.'});
    const token=await makeToken(data);
    delete data.password_hash;
    return json(res,200,{token,user:data});
  } catch(e) { return json(res,500,{error:e.message||'Server error.'}); }
};
