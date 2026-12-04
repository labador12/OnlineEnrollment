<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Student registration · Luneta University</title>
  <link rel="stylesheet" href="assets/css/app.css?v=9">
  <style>
    body{min-height:100vh;display:grid;place-items:center;background:linear-gradient(135deg,#102541,#214b70);padding:20px}.login-card{width:min(420px,100%);background:#fff;border-radius:18px;padding:34px;box-shadow:0 20px 60px #07182b55}.login-brand{display:flex;align-items:center;gap:10px;margin-bottom:28px;color:#102541}.login-brand-mark{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:#102541;color:#fff;font:800 21px Manrope}.login-brand b{display:block;font:800 19px Manrope}.login-brand small{font-size:8px;letter-spacing:2px;color:#8290a0}.login-card h1{font:700 23px Manrope;color:#162a40;margin:0 0 7px}.login-card p{font-size:11px;color:#8290a0;margin:0 0 22px}.login-field{display:grid;gap:6px;margin-bottom:14px}.login-field label{font-size:10px;font-weight:600;color:#5b6c7e}.login-field input{height:41px;border:1px solid #e1e8ef;border-radius:8px;padding:0 11px;outline:none}.login-field input:focus{border-color:#6e9bd5;box-shadow:0 0 0 3px #e1edfc}.login-button{width:100%;height:42px;border:0;border-radius:8px;background:#102541;color:#fff;font-weight:600;margin-top:4px}.login-button:hover{background:#1d466c}.login-error{display:none;background:#fff0f0;color:#a64242;border-radius:8px;padding:10px;font-size:10px;margin-bottom:13px}.login-back{display:block;text-align:center;margin-top:17px;color:#5276a0;text-decoration:none;font-size:10px}
  </style>
</head>
<body>
  <main class="login-card">
    <div class="login-brand"><span class="login-brand-mark">L</span><span><b>Luneta</b><small>UNIVERSITY</small></span></div>
    <h1>Create a student account</h1>
    <p>Register as a student to access the enrollment portal.</p>
    <div class="login-error" id="registerError" role="alert"></div>
    <form id="registerForm">
      <div class="login-field"><label for="fullName">Full name</label><input id="fullName" autocomplete="name" required></div>
      <div class="login-field"><label for="studentNumber">Student number</label><input id="studentNumber" required></div>
      <div class="login-field"><label for="registerEmail">Email address</label><input id="registerEmail" type="email" autocomplete="email" required></div>
      <div class="login-field"><label for="registerPassword">Password (at least 8 characters)</label><input id="registerPassword" type="password" autocomplete="new-password" minlength="8" required></div>
      <button class="login-button" type="submit">Create student account</button>
    </form>
    <a class="login-back" href="login.php">Already have an account? Sign in</a>
  </main>
  <script>
    const form=document.getElementById('registerForm'),error=document.getElementById('registerError');
    form.addEventListener('submit',async event=>{event.preventDefault();error.style.display='none';const button=form.querySelector('button');button.disabled=true;button.textContent='Creating account…';try{const response=await fetch('api/register',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},credentials:'same-origin',body:JSON.stringify({name:document.getElementById('fullName').value,student_number:document.getElementById('studentNumber').value,email:document.getElementById('registerEmail').value,password:document.getElementById('registerPassword').value})});const data=await response.json();if(!response.ok)throw new Error(data.message||'Registration failed.');window.location.href='./#dashboard';}catch(e){error.textContent=e.message;error.style.display='block';button.disabled=false;button.textContent='Create student account';}});
  </script>
</body>
</html>
