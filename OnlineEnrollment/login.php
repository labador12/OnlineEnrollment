<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sign in · Luneta University</title>
  <link rel="stylesheet" href="assets/css/app.css?v=10">
  <style>
    body{min-height:100vh;display:grid;place-items:center;background:linear-gradient(135deg,#102541,#214b70);padding:20px}.login-card{width:min(420px,100%);background:#fff;border-radius:18px;padding:34px;box-shadow:0 20px 60px #07182b55}.login-brand{display:flex;align-items:center;gap:10px;margin-bottom:28px;color:#102541}.login-brand-mark{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:#102541;color:#fff;font:800 21px Manrope}.login-brand b{display:block;font:800 19px Manrope}.login-brand small{font-size:8px;letter-spacing:2px;color:#8290a0}.login-card h1{font:700 23px Manrope;color:#162a40;margin:0 0 7px}.login-card p{font-size:11px;color:#8290a0;margin:0 0 22px}.login-field{display:grid;gap:6px;margin-bottom:14px}.login-field label{font-size:10px;font-weight:600;color:#5b6c7e}.login-field input{height:41px;border:1px solid #e1e8ef;border-radius:8px;padding:0 11px;outline:none}.login-field input:focus{border-color:#6e9bd5;box-shadow:0 0 0 3px #e1edfc}.login-button{width:100%;height:42px;border:0;border-radius:8px;background:#102541;color:#fff;font-weight:600;margin-top:4px}.login-button:hover{background:#1d466c}.login-error{display:none;background:#fff0f0;color:#a64242;border-radius:8px;padding:10px;font-size:10px;margin-bottom:13px}.login-back{display:block;text-align:center;margin-top:17px;color:#5276a0;text-decoration:none;font-size:10px}
  </style>
</head>
<body>
  <main class="login-card">
    <div class="login-brand"><span class="login-brand-mark">L</span><span><b>Luneta</b><small>UNIVERSITY</small></span></div>
    <h1>Welcome back</h1><p>Sign in to your student portal.</p>
    <div class="login-error" id="loginError" role="alert"></div>
    <form id="loginForm">
      <div class="login-field"><label for="email">Email address</label><input id="email" type="email" autocomplete="username" required placeholder="you@example.edu"></div>
      <div class="login-field"><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" required></div>
      <button class="login-button" type="submit">Sign in</button>
    </form>
    <a class="login-back" href="register.php">New student? Create an account</a>
    <a class="login-back" href="./">← Back to portal</a>
  </main>
  <script>
    const loginForm=document.getElementById('loginForm'),error=document.getElementById('loginError');
    async function send(form,endpoint,payload,label){const button=form.querySelector('button');error.style.display='none';button.disabled=true;button.textContent='Please wait…';try{const response=await fetch(`api/${endpoint}`,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},credentials:'same-origin',body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.message||'Request failed.');window.location.href=data.role==='admin'?'./#enrollment':'./#dashboard';}catch(e){error.textContent=e.message;error.style.display='block';button.disabled=false;button.textContent=label;}}
    loginForm.addEventListener('submit',event=>{event.preventDefault();send(loginForm,'login',{email:document.getElementById('email').value,password:document.getElementById('password').value},'Sign in');});
  </script>
</body>
</html>
