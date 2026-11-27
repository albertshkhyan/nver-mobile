// Maestro runScript (GraalJS): reads the E2E customer's gift requests from the real API, so a flow
// can check what the server stored after the app sent a form.
//   env MODE=before  → output.countBefore
//   env MODE=after   → output.countAfter and output.newest (the details of the newest request)
//   env MODE=rich    → output.richId: the newest request with photos (else the newest), or ''
// Needs E2E_API_URL, E2E_EMAIL, E2E_PASSWORD (passed by e2e/run.sh).
var UA = 'nver-e2e/1.0'; // the server's firewall refuses some default User-Agents
var base = E2E_API_URL;

function call(method, path, token, body) {
  var headers = { 'User-Agent': UA, Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  var opts = { headers: headers };
  if (body) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  var res = method === 'GET' ? http.get(base + path, opts) : http.post(base + path, opts);
  if (!res.ok && res.status !== 204) throw new Error(method + ' ' + path + ' → ' + res.status + ' ' + res.body);
  return res.body ? json(res.body) : null;
}

var session = call('POST', '/api/v1/auth/login', null, { email: E2E_EMAIL, password: E2E_PASSWORD });
var items = call('GET', '/api/v1/gift-requests', session.accessToken).items;
if (MODE === 'before') {
  output.countBefore = items.length;
} else if (MODE === 'rich') {
  output.richId = items.length ? items[0].id : '';
  for (var i = 0; i < items.length && i < 10; i++) {
    var d = call('GET', '/api/v1/gift-requests/' + items[i].id, session.accessToken);
    if (d.photos.length > 0 && d.inspirationLinks.length > 0) {
      output.richId = d.id;
      output.rich = d;
      break;
    }
  }
} else {
  output.countAfter = items.length;
  output.newest = items.length ? call('GET', '/api/v1/gift-requests/' + items[0].id, session.accessToken) : null;
  output.newestLinks = output.newest ? output.newest.inspirationLinks.join(' ') : '';
  output.newestPhotos = output.newest ? output.newest.photos.length : 0;
}
call('POST', '/api/v1/auth/logout', null, { refreshToken: session.refreshToken });
