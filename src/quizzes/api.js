export async function apiGet(url, headers={}) {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`GET ${url} ${res.status}`);
    return res.json();
  }
  export async function apiPost(url, body={}, headers={}) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`POST ${url} ${res.status}`);
    return res.json();
  }
  export async function apiPatch(url, body={}, headers={}) {
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`PATCH ${url} ${res.status}`);
    return res.json();
  }
  export async function apiDelete(url, headers={}) {
    const res = await fetch(url, { method: "DELETE", headers });
    if (!res.ok) throw new Error(`DELETE ${url} ${res.status}`);
    return res.json();
  }
  