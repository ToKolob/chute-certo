const $ = (s) => document.querySelector(s);
const fmt = (n) => n?.toLocaleString("pt-BR") ?? "—";
let round,
  busy = false;
async function refresh(value) {
  if (busy) return;
  busy = true;
  $("form button").disabled = true;
  try {
    const r = await fetch(
      "/game",
      value
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ round, value }),
          }
        : {},
    );
    if (!r.ok) throw Error();
    const d = await r.json();
    $("#nick").textContent = d.name;
    $("#roundNo").textContent = d.round;
    for (const key of ["tries", "last", "best"])
      $("#" + key).textContent = fmt(d[key]);
    if (value || round !== d.round || $("#msg").dataset.error)
      $("#msg").textContent =
        d.message || (round && round !== d.round ? "Nova rodada!" : "");
    delete $("#msg").dataset.error;
    round = d.round;
    $("#board").replaceChildren(
      ...d.top.map(({ name, best }, i) => {
        const row = document.createElement("div");
        row.className = "row";
        row.textContent = i + 1 + "º  " + name;
        const b = document.createElement("b");
        b.textContent = fmt(best) + " pts";
        row.append(b);
        return row;
      }),
    );
    if (!d.top.length) $("#board").append($("#empty").content.cloneNode(true));
    if (value) {
      $("input").select();
    }
  } catch {
    $("#msg").textContent = "Falha na conexão. Tentando reconectar…";
    $("#msg").dataset.error = "1";
  } finally {
    busy = false;
    $("form button").disabled = !round;
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  const s = $("input").value.trim();
  if (
    !/^(?:\d{1,7}|\d{1,3}(?:\.\d{3}){1,2})$/.test(s) ||
    +s.replaceAll(".", "") < 1 ||
    +s.replaceAll(".", "") > 1000000
  ) {
    $("#msg").textContent = "Digite um inteiro de 1 a 1.000.000.";
    return;
  }
  refresh(+s.replaceAll(".", ""));
};
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
}, 20000);
