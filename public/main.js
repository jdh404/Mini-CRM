var loggedIn = false;
var user = null;

function openLoginModal() {
  document.getElementById('loginModal').style.display = 'flex';
}
function closeLoginModal() {
  document.getElementById('loginModal').style.display = 'none';
}
function openRegisterModal() {
  document.getElementById('registerModal').style.display = 'flex';
}
function closeRegisterModal() {
  document.getElementById('registerModal').style.display = 'none';
}
function loadAllCustomers() {
  loadCustomers();
}
// ----------------------------------------------------------------------

function register() {
  var u = document.getElementById('regUsername').value;
  var e = document.getElementById('regEmail').value;
  var p = document.getElementById('regPassword').value;

  fetch('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: u, email: e, password: p })
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      alert('Błąd: ' + data.error);
    } else {
      alert('Rejestracja ok!');
      document.getElementById('registerForm').reset();
      closeRegisterModal(); 
    }
  })
  .catch(err => alert('Błąd: ' + err));
}

function login() {
  var u = document.getElementById('loginUsername').value;
  var p = document.getElementById('loginPassword').value;

  fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: u, password: p }),
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      alert('Błąd: ' + data.error);
    } else {
      closeLoginModal();
      checkAuth();
      document.getElementById('loginForm').reset();
    }
  })
  .catch(err => alert('Błąd: ' + err));
}

function logout() {
  fetch('/api/logout', {
    method: 'POST',
    credentials: 'include'
  })
  .then(res => {
    loggedIn = false;
    user = null;
    showUI();
  })
  .catch(err => alert('Błąd: ' + err));
}

function checkAuth() {
  fetch('/api/me', {
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      loggedIn = false;
    } else {
      loggedIn = true;
      user = data;
    }
    showUI();
  })
  .catch(err => {
    loggedIn = false;
    showUI();
  });
}

function showUI() {
  var auth = document.getElementById('authSection');
  var app = document.getElementById('appSection');
  
  var loginBtn = document.getElementById('loginBtn');
  var registerBtn = document.getElementById('registerBtn');
  var userMenuBtn = document.getElementById('userMenuBtn');
  var logoutBtn = document.getElementById('logoutBtn');

  if (loggedIn && user) {
    if (auth) auth.style.display = 'none';
    if (app) app.style.display = 'block';
    if (loginBtn) loginBtn.style.display = 'none';
    if (registerBtn) registerBtn.style.display = 'none';
    if (userMenuBtn) userMenuBtn.style.display = 'inline-block';
    if (logoutBtn) logoutBtn.style.display = 'inline-block';
    
    document.getElementById('username').textContent = user.username;
    loadCustomers();
  } else {
    if (auth) auth.style.display = 'block';
    if (app) app.style.display = 'none';
    if (loginBtn) loginBtn.style.display = 'inline-block';
    if (registerBtn) registerBtn.style.display = 'inline-block';
    if (userMenuBtn) userMenuBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'none';
  }
}

function addCustomer() {
  var f = document.getElementById('firstName').value;
  var l = document.getElementById('lastName').value;
  var e = document.getElementById('email').value;
  var ph = document.getElementById('phone').value;

  if (!f || !l || !e) {
    alert('Podaj imię, nazwisko, email');
    return;
  }

  fetch('/api/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ first_name: f, last_name: l, email: e, phone: ph }),
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      alert('Błąd: ' + data.error);
    } else {
      alert('Dodano!');
      document.getElementById('addCustomerForm').reset();
      loadCustomers();
    }
  })
  .catch(err => alert('Błąd: ' + err));
}

function loadCustomers() {
  fetch('/api/customers', {
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    displayCustomers(data);
  })
  .catch(err => alert('Błąd: ' + err));
}

function searchCustomers() {
  var ln = document.getElementById('searchLastName').value;

  if (!ln) {
    alert('Wpisz nazwisko');
    return;
  }

  fetch('/api/customers/search?last_name=' + ln, {
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    displayCustomers(data);
  })
  .catch(err => alert('Błąd: ' + err));
}

function displayCustomers(klienci) {
  var div = document.getElementById('results');
  div.innerHTML = '';

  if (!klienci || klienci.length === 0) {
    var p = document.createElement('p');
    p.style.textAlign = 'center';
    p.style.color = '#72767D';
    p.style.padding = '20px';
    p.textContent = 'Brak klientów';
    div.appendChild(p);
    return;
  }

  for (var i = 0; i < klienci.length; i++) {
    var k = klienci[i];
    var custDiv = document.createElement('div');
    custDiv.className = 'customer';
    
    var nameDiv = document.createElement('div');
    nameDiv.innerHTML = '<strong></strong>';
    nameDiv.querySelector('strong').textContent = k.first_name + ' ' + k.last_name;
    custDiv.appendChild(nameDiv);
    
    var emailDiv = document.createElement('div');
    emailDiv.textContent = 'mail ' + k.email;
    custDiv.appendChild(emailDiv);
    
    var phoneDiv = document.createElement('div');
    phoneDiv.textContent = 'phone  ' + (k.phone || '-');
    custDiv.appendChild(phoneDiv);
    
    var actDiv = document.createElement('div');
    actDiv.className = 'customer-actions';
    
    var editBtn = document.createElement('button');
    editBtn.textContent = ' Edytuj';
    editBtn.onclick = (function(id) { return function() { editCustomer(id); }; })(k.id);
    actDiv.appendChild(editBtn);
    
    var delBtn = document.createElement('button');
    delBtn.className = 'delete';
    delBtn.textContent = 'Usuń';
    delBtn.onclick = (function(id) { return function() { deleteCustomer(id); }; })(k.id);
    actDiv.appendChild(delBtn);
    
    custDiv.appendChild(actDiv);
    div.appendChild(custDiv);
  }
}

function editCustomer(id) {
  var f = prompt('Imię:');
  if (!f) return;

  var l = prompt('Nazwisko:');
  if (!l) return;

  var e = prompt('Email:');
  if (!e) return;

  var ph = prompt('Telefon:');

  fetch('/api/customers/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ first_name: f, last_name: l, email: e, phone: ph }),
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      alert('Błąd: ' + data.error);
    } else {
      alert('Zaktualizowano!');
      loadCustomers();
    }
  })
  .catch(err => alert('Błąd: ' + err));
}

function deleteCustomer(id) {
  if (!confirm('Usunąć?')) return;

  fetch('/api/customers/' + id, {
    method: 'DELETE',
    credentials: 'include'
  })
  .then(res => res.json())
  .then(data => {
    if (data.error) {
      alert('Błąd: ' + data.error);
    } else {
      alert('Usunięto!');
      loadCustomers();
    }
  })
  .catch(err => alert('Błąd: ' + err));
}

document.addEventListener('DOMContentLoaded', function() {
  checkAuth();

  if (document.getElementById('loginForm')) {
    document.getElementById('loginForm').addEventListener('submit', function(e) {
      e.preventDefault();
      login();
    });
  }

  if (document.getElementById('registerForm')) {
    document.getElementById('registerForm').addEventListener('submit', function(e) {
      e.preventDefault();
      register();
    });
  }

  if (document.getElementById('addCustomerForm')) {
    document.getElementById('addCustomerForm').addEventListener('submit', function(e) {
      e.preventDefault();
      addCustomer();
    });
  }

  if (document.getElementById('searchForm')) {
    document.getElementById('searchForm').addEventListener('submit', function(e) {
      e.preventDefault();
      searchCustomers();
    });
  }
});