window.ERP_API = (function () {
  var TOKEN_KEY = "erp_token_v1";
  function base() {
    return String(window.ERP_API_URL || "").replace(/\/$/, "");
  }
  function token() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }
  function setToken(value) {
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  }
  function request(method, path, body) {
    var options = { method: method, headers: { "Content-Type": "application/json" } };
    if (token()) options.headers.Authorization = "Bearer " + token();
    if (body !== undefined) options.body = JSON.stringify(body);
    return fetch(base() + path, options).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var message = (data && data.error) || ("خطأ من السيرفر (" + res.status + ")");
          throw new Error(message);
        }
        return data;
      });
    }).catch(function (err) {
      if (err instanceof TypeError) {
        throw new Error("تعذر الاتصال بالسيرفر، تأكد أن الباك إند شغال على " + base());
      }
      throw err;
    });
  }
  return {
    base: base,
    token: token,
    setToken: setToken,
    publicSettings: function () { return request("GET", "/api/public/settings"); },
    login: function (email, password) {
      return request("POST", "/api/auth/login", { email: email, password: password }).then(function (data) {
        setToken(data.token);
        return data;
      });
    },
    me: function () { return request("GET", "/api/auth/me"); },
    updateProfile: function (profile) { return request("PUT", "/api/auth/profile", profile); },
    changePassword: function (currentPassword, newPassword) {
      return request("POST", "/api/auth/change-password", { currentPassword: currentPassword, newPassword: newPassword });
    },
    forgotPassword: function (email) { return request("POST", "/api/auth/forgot-password", { email: email }); },
    resetPassword: function (token, newPassword) {
      return request("POST", "/api/auth/reset-password", { token: token, newPassword: newPassword });
    },
    bootstrap: function () { return request("GET", "/api/bootstrap"); },
    create: function (collection, row) { return request("POST", "/api/" + collection, row); },
    update: function (collection, id, row) { return request("PUT", "/api/" + collection + "/" + encodeURIComponent(id), row); },
    remove: function (collection, id) { return request("DELETE", "/api/" + collection + "/" + encodeURIComponent(id)); },
    saveSettings: function (settings) { return request("PUT", "/api/settings", settings); },
    reset: function () { return request("POST", "/api/admin/reset", {}); },
    platformCompanies: function () { return request("GET", "/api/platform/companies"); },
    platformStats: function () { return request("GET", "/api/platform/stats"); },
    createCompany: function (company) { return request("POST", "/api/platform/companies", company); },
    updateCompany: function (id, company) { return request("PUT", "/api/platform/companies/" + encodeURIComponent(id), company); },
    deleteCompany: function (id) { return request("DELETE", "/api/platform/companies/" + encodeURIComponent(id)); },
    platformCompanyUsers: function (id) { return request("GET", "/api/platform/companies/" + encodeURIComponent(id) + "/users"); },
    platformUpdateUserPermissions: function (companyId, userId, data) {
      return request("PUT", "/api/platform/companies/" + encodeURIComponent(companyId) + "/users/" + encodeURIComponent(userId) + "/permissions", data);
    },
    updateUserPermissions: function (id, data) { return request("PUT", "/api/users/" + encodeURIComponent(id) + "/permissions", data); },
    exportData: function () { return request("GET", "/api/admin/export"); },
    reportsList: function () { return request("GET", "/api/reports/list"); },
    journal: function (params) {
      var q = [];
      Object.keys(params || {}).forEach(function (k) { if (params[k]) q.push(k + "=" + encodeURIComponent(params[k])); });
      return request("GET", "/api/journal" + (q.length ? "?" + q.join("&") : ""));
    },
    createJournal: function (entry) { return request("POST", "/api/journal", entry); },
    deleteJournal: function (id) { return request("DELETE", "/api/journal/" + encodeURIComponent(id)); },
    report: function (type, from, to, account) {
      var q = [];
      if (from) q.push("from=" + encodeURIComponent(from));
      if (to) q.push("to=" + encodeURIComponent(to));
      if (account) q.push("account=" + encodeURIComponent(account));
      return request("GET", "/api/reports/" + encodeURIComponent(type) + (q.length ? "?" + q.join("&") : ""));
    },
    importData: function (data) { return request("POST", "/api/admin/import", data); },
    posCheckout: function (data) { return request("POST", "/api/pos/checkout", data); },
    posOpenShift: function (data) { return request("POST", "/api/pos/shifts/open", data); },
    posCloseShift: function (id, data) { return request("POST", "/api/pos/shifts/" + encodeURIComponent(id) + "/close", data); },
    assistantAsk: function (question, lang) { return request("POST", "/api/assistant/ask", { question: question, lang: lang }); },
    fingerprintImport: function (rows) { return request("POST", "/api/fingerprint/import", { rows: rows }); },
    fingerprintPunch: function (data) { return request("POST", "/api/fingerprint/punch", data); },
    fingerprintApiKey: function () { return request("POST", "/api/fingerprint/api-key", {}); }
  };
})();
