import React, { useState, useMemo } from "react";

// Power BI Öyrənmə Lab — Single-file React component (cleaned and parser-safe)
// Notes on fixes made to resolve JSX parse issues:
// 1) Avoided embedding potentially ambiguous raw characters directly inside JSX children
//    (e.g. internal double-quotes) by moving long texts into JS string constants.
// 2) Avoided extra parentheses around JSX returned directly from Array.map to reduce
//    any parser ambiguity in constrained environments.
// 3) Computed dynamic SVG viewBox outside of JSX and passed as a variable.
// 4) Replaced literal less/greater symbols in option values with textual values
//    for internal logic and used HTML entities for display where needed.

export default function PowerBILab() {
  // sample dataset (sales)
  const sampleData = useMemo(() => {
    return [
      { OrderID: 1001, Date: "2025-01-02", Region: "Baku", Product: "Widget A", Sales: 120, Quantity: 2 },
      { OrderID: 1002, Date: "2025-01-03", Region: "Ganja", Product: "Widget B", Sales: 75, Quantity: 1 },
      { OrderID: 1003, Date: "2025-01-05", Region: "Baku", Product: "Widget A", Sales: 200, Quantity: 4 },
      { OrderID: 1004, Date: "2025-01-07", Region: "Sumqayit", Product: "Widget C", Sales: 50, Quantity: 1 },
      { OrderID: 1005, Date: "2025-02-01", Region: "Ganja", Product: "Widget A", Sales: 95, Quantity: 2 },
      { OrderID: 1006, Date: "2025-02-08", Region: "Baku", Product: "Widget B", Sales: 130, Quantity: 3 },
      { OrderID: 1007, Date: "2025-02-09", Region: "Sheki", Product: "Widget C", Sales: 40, Quantity: 1 },
    ];
  }, []);

  const [data, setData] = useState(sampleData);
  const [selectedLesson, setSelectedLesson] = useState("import");
  const [log, setLog] = useState(["Lab açıldı — dərs seçin və işləməyə başlayın."]);

  function appendLog(text) {
    setLog((l) => [text, ...l].slice(0, 200));
  }

  // --- CSV download ---
  function downloadCSV() {
    const rows = data;
    if (!rows || rows.length === 0) {
      appendLog("CSV yüklənmədi — data boşdur.");
      return;
    }
    const header = Object.keys(rows[0]).join(",");
    const csv = [header, ...rows.map((r) => Object.values(r).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sales_sample.csv";
    a.click();
    URL.revokeObjectURL(url);
    appendLog("CSV yükləndi: sales_sample.csv");
  }

  // --- Query Editor (basic operations) ---
  function removeColumn(col) {
    const newData = data.map((r) => {
      const copy = { ...r };
      delete copy[col];
      return copy;
    });
    setData(newData);
    appendLog(`Sütun silindi: ${col}`);
  }

  function filterRows(col, op, value) {
    // op: 'gt' | 'lt' | 'eq' | 'contains'
    const opMap = { gt: '>', lt: '<', eq: '=', contains: 'contains' };
    const newData = data.filter((r) => {
      if (!(col in r)) return true;
      const v = r[col];
      if (op === 'gt') return Number(v) > Number(value);
      if (op === 'lt') return Number(v) < Number(value);
      if (op === 'eq') return String(v) === String(value);
      if (op === 'contains') return String(v).includes(String(value));
      return true;
    });
    setData(newData);
    appendLog(`Sətirlər süzülüb: ${col} ${opMap[op] || op} ${value}`);
  }

  function splitColumn(col, separator, newCols) {
    const newData = data.map((r) => {
      const parts = String(r[col]).split(separator);
      const copy = { ...r };
      newCols.forEach((nc, i) => (copy[nc] = parts[i] ?? ""));
      return copy;
    });
    setData(newData);
    appendLog(`Sütun bölündü: ${col} -> ${newCols.join(", ")}`);
  }

  function aggregate(groupByCol, aggCol, aggFunc) {
    // Group rows by groupByCol and compute aggregate
    const groups = {};
    data.forEach((r) => {
      const key = r[groupByCol] !== undefined ? String(r[groupByCol]) : '__NULL__';
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });

    const result = Object.keys(groups).map((key) => {
      const rows = groups[key];
      const values = rows.map((x) => Number(x[aggCol]) || 0);
      let agg = 0;
      if (aggFunc === 'sum') agg = values.reduce((a, b) => a + b, 0);
      if (aggFunc === 'avg') agg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
      if (aggFunc === 'count') agg = values.length;
      const out = { [groupByCol]: key };
      out[`${aggFunc}_${aggCol}`] = Number(Number(agg).toFixed(2));
      return out;
    });

    setData(result);
    appendLog(`Qruplaşdırma: ${groupByCol}, ${aggFunc}(${aggCol})`);
  }

  // --- DAX-like measure simulator ---
  const [measureExpr, setMeasureExpr] = useState("TotalSales = SUM(Sales)");
  const [measureResult, setMeasureResult] = useState(null);

  function runMeasure() {
    const expr = measureExpr.trim();
    const m = expr.match(/^(\w+)\s*=\s*(SUM|AVERAGE|COUNT)\((\w+)\)$/i);
    if (!m) {
      setMeasureResult("Format xətası. Məsələn: TotalSales = SUM(Sales)");
      appendLog("Measure işləmədi — format xətası");
      return;
    }
    const [, name, func, col] = m;
    const vals = data.map((r) => r[col]).filter((v) => v !== undefined);
    let value = 0;
    if (func.toLowerCase() === "sum") value = vals.reduce((a, b) => a + Number(b), 0);
    if (func.toLowerCase() === "average") value = vals.length ? vals.reduce((a, b) => a + Number(b), 0) / vals.length : 0;
    if (func.toLowerCase() === "count") value = vals.length;
    setMeasureResult(`${name} = ${Number(value).toFixed(2)}`);
    appendLog(`Measure işlədildi: ${name}`);
  }

  // --- Reset data ---
  function resetData() {
    setData(sampleData);
    appendLog("Data sıfırlandı — orijinal nümunəyə qayıdıldı.");
  }

  // long UI strings moved to variables to avoid inline ambiguous characters in JSX
  const footerText = 'Yaradılıb: Power BI iş ax\u0131n\u0131n\u0131 "öyr\u0259n\u0259rk\u0259n et" prinsipi il\u0259 m\u0259\u015Fq etmək \u00FC\u00E7\u00FCn. Real Power BI Desktop il\u0259 yana\u015F\u0131 istifade et; buradaki add\u0131mlar\u0131n m\u0259ntiqi eynidir.';
  const clusterHint = 'Bu chart JS ilə yarad\u0131l\u0131b — Power BI-də eyni nətic\u0259ni g\u00F6rm\u0259k \u00FC\u00E7\u00FCn "Clustered column chart" istifade edin.';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-6 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl md:text-3xl font-bold">Power BI Öyrənmə Lab — İlə İşləyərək</h1>
          <div className="text-sm text-slate-600">Praktik addımlar — import, transform, measure, visualize</div>
        </header>

        <main className="grid md:grid-cols-3 gap-6">
          <aside className="md:col-span-1 bg-white p-4 rounded-2xl shadow-sm">
            <h2 className="font-semibold mb-2">Dərslər</h2>
            <nav className="space-y-2 text-sm">
              <button className={`w-full text-left p-2 rounded ${selectedLesson === "import" ? "bg-slate-100" : "hover:bg-slate-50"}`} onClick={() => setSelectedLesson('import')}>1. Import (Məlumatın gətirilməsi)</button>
              <button className={`w-full text-left p-2 rounded ${selectedLesson === "transform" ? "bg-slate-100" : "hover:bg-slate-50"}`} onClick={() => setSelectedLesson('transform')}>2. Data shaping / Query Editor</button>
              <button className={`w-full text-left p-2 rounded ${selectedLesson === "measure" ? "bg-slate-100" : "hover:bg-slate-50"}`} onClick={() => setSelectedLesson('measure')}>3. Measures (DAX əsasları)</button>
              <button className={`w-full text-left p-2 rounded ${selectedLesson === "visual" ? "bg-slate-100" : "hover:bg-slate-50"}`} onClick={() => setSelectedLesson('visual')}>4. Visuals (Sadə qrafiklər)</button>
              <button className={`w-full text-left p-2 rounded ${selectedLesson === "export" ? "bg-slate-100" : "hover:bg-slate-50"}`} onClick={() => setSelectedLesson('export')}>5. Export & Report hazırlanması</button>
            </nav>

            <div className="mt-4 border-t pt-4 text-xs text-slate-500">
              Məqsəd: Power BI Desktop iş ax\u0131n\u0131 burada praktika ed\u0259r\u0259k öyr\u0259nm\u0259k. Bu sayt real Power BI deyil — amma etdiyiniz add\u0131mlar\u0131n məntiqi eynidir.
            </div>
          </aside>

          <section className="md:col-span-2 space-y-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm">
              {selectedLesson === 'import' && (
                <div>
                  <h3 className="font-semibold mb-2">1. Import</h3>
                  <p className="text-sm text-slate-600">Power BI-də faylı (CSV, Excel), məlumat mənbəyini (SQL, Web) və s. seçirsiniz. Burada nümunə CSV-ni yükləyib Power BI Desktop-a idxal edə bilərsiniz.</p>
                  <div className="mt-3 flex gap-2">
                    <button className="px-4 py-2 rounded-xl border" onClick={downloadCSV}>CSV yüklə</button>
                    <button className="px-4 py-2 rounded-xl border" onClick={resetData}>Nümunəni geri qaytar</button>
                  </div>
                </div>
              )}

              {selectedLesson === 'transform' && (
                <div>
                  <h3 className="font-semibold mb-2">2. Query Editor (Data shaping)</h3>
                  <p className="text-sm text-slate-600">Power Query-də sütunları silmək, sətirləri süzmək, sütunları bölmək və qruplaşdırmaq əsas əməliyyatlardır. Bunları aşağıdan canlı təcrübədə sınayın.</p>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 border rounded">
                      <h4 className="font-medium">Sütun sil</h4>
                      <div className="flex gap-2 mt-2">
                        <select id="colRm" className="flex-1 p-2 border rounded">
                          {Object.keys(data[0] || {}).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <button className="px-3 py-2 border rounded" onClick={() => {
                          const sel = document.getElementById('colRm');
                          if (sel) removeColumn(sel.value);
                        }}>Sil</button>
                      </div>
                    </div>

                    <div className="p-3 border rounded">
                      <h4 className="font-medium">Süz</h4>
                      <div className="flex gap-2 mt-2">
                        <select id="filterCol" className="p-2 border rounded">
                          {Object.keys(data[0] || {}).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select id="filterOp" className="p-2 border rounded">
                          <option value="gt">&gt;</option>
                          <option value="lt">&lt;</option>
                          <option value="eq">=</option>
                          <option value="contains">contains</option>
                        </select>
                        <input id="filterVal" className="p-2 border rounded" placeholder="Dəyər" />
                        <button className="px-3 py-2 border rounded" onClick={() => {
                          const c = document.getElementById('filterCol');
                          const o = document.getElementById('filterOp');
                          const v = document.getElementById('filterVal');
                          if (c && o && v) filterRows(c.value, o.value, v.value);
                        }}>Tətbiq et</button>
                      </div>
                    </div>

                    <div className="p-3 border rounded">
                      <h4 className="font-medium">Sütunu böl</h4>
                      <div className="flex gap-2 mt-2">
                        <select id="splitCol" className="p-2 border rounded">
                          {Object.keys(data[0] || {}).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <input id="splitSep" className="p-2 border rounded" placeholder="separator" defaultValue="," />
                        <input id="splitNew" className="p-2 border rounded" placeholder="new1,new2" />
                        <button className="px-3 py-2 border rounded" onClick={() => {
                          const c = document.getElementById('splitCol');
                          const s = document.getElementById('splitSep');
                          const n = document.getElementById('splitNew');
                          if (c && s && n) splitColumn(c.value, s.value, n.value.split(',').map(x => x.trim()));
                        }}>Böl</button>
                      </div>
                    </div>

                    <div className="p-3 border rounded">
                      <h4 className="font-medium">Qruplaşdırma / Aggregate</h4>
                      <div className="flex gap-2 mt-2">
                        <select id="grpCol" className="p-2 border rounded">
                          {Object.keys(data[0] || {}).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select id="aggCol" className="p-2 border rounded">
                          {Object.keys(data[0] || {}).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select id="aggFunc" className="p-2 border rounded">
                          <option value="sum">sum</option>
                          <option value="avg">avg</option>
                          <option value="count">count</option>
                        </select>
                        <button className="px-3 py-2 border rounded" onClick={() => {
                          const g = document.getElementById('grpCol');
                          const a = document.getElementById('aggCol');
                          const f = document.getElementById('aggFunc');
                          if (g && a && f) aggregate(g.value, a.value, f.value);
                        }}>Qruplaşdır</button>
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {selectedLesson === 'measure' && (
                <div>
                  <h3 className="font-semibold mb-2">3. Measures (DAX)</h3>
                  <p className="text-sm text-slate-600">DAX ifadələrinin əsas ideyası: ölçü (measure) hesablamaq — cəmlər, ortalamalar, nisbətlər. Aşağıda sadə bir simulyator var.</p>
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 border rounded">
                      <textarea className="w-full p-2 border rounded" rows={3} value={measureExpr} onChange={(e) => setMeasureExpr(e.target.value)} />
                      <div className="flex gap-2 mt-2">
                        <button className="px-3 py-2 border rounded" onClick={runMeasure}>İşlə</button>
                        <button className="px-3 py-2 border rounded" onClick={() => { setMeasureExpr('TotalSales = SUM(Sales)'); appendLog('Measure nümunəsi təyin edildi.'); }}>Nümunə qoy</button>
                      </div>
                      {measureResult && <div className="mt-2 text-sm">Nəticə: <strong>{measureResult}</strong></div>}
                    </div>

                    <div className="p-3 border rounded text-sm">
                      <h4 className="font-medium">DAX nümunələri</h4>
                      <ul className="mt-2 space-y-1">
                        <li><code>TotalSales = SUM(Sales)</code> — Cəmi hesabla</li>
                        <li><code>AvgSale = AVERAGE(Sales)</code> — Ortalama</li>
                        <li><code>CountOrders = COUNT(OrderID)</code> — Sifariş sayı</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {selectedLesson === 'visual' && (
                <div>
                  <h3 className="font-semibold mb-2">4. Visuals</h3>
                  <p className="text-sm text-slate-600">Power BI-də vizuallar paneldən seçilib sürüklənir. Burada canlı nümunə üçün sadə cədvəl göstəririk və kiçik çart təqdim edirik.</p>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-3 border rounded overflow-auto">
                      <h4 className="font-medium">Cədvəl</h4>
                      <table className="w-full text-sm mt-2 border-collapse">
                        <thead>
                          <tr className="text-left">
                            {Object.keys(data[0] || {}).map((h) => <th key={h} className="pr-4 pb-2">{h}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {data.map((r, i) => (
                            <tr key={i} className="border-t">
                              <td colSpan={999} className="py-2">
                                <div className="flex gap-3 text-xs flex-wrap">
                                  {Object.entries(r).map(([k, v]) => <span key={k} className="px-2 py-1 bg-slate-50 rounded">{k}: {String(v)}</span>)}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-3 border rounded">
                      <h4 className="font-medium">Sadə bar chart (simulyasiya)</h4>
                      <BarChart data={data} seriesKey="Sales" categoryKey="Region" />
                      <div className="text-xs text-slate-500 mt-2">{clusterHint}</div>
                    </div>

                  </div>
                </div>
              )}

              {selectedLesson === 'export' && (
                <div>
                  <h3 className="font-semibold mb-2">5. Export & Report</h3>
                  <p className="text-sm text-slate-600">Power BI-də report-u .pbix faylı şəklində saxlayırsınız, və ya Export -&gt; PDF/PowerPoint edə bilərsiniz. Burada isə hazır hesabat komponentlərini yığıb yükləmək üçün CSV çıxara bilərsiniz.</p>
                  <div className="mt-3 flex gap-2">
                    <button className="px-4 py-2 border rounded" onClick={downloadCSV}>CSV Yüklə (Report üçün)</button>
                    <button className="px-4 py-2 border rounded" onClick={() => { appendLog('Report üçün göstəriş: Power BI Desktop-da Page yarat, vizualları düzənlə, sonra Export et.'); }}>Report göstərişi</button>
                  </div>
                </div>
              )}

            </div>

            <div className="bg-white p-4 rounded-2xl shadow-sm">
              <h3 className="font-semibold mb-2">Lab Konsolu</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-3 border rounded max-h-56 overflow-auto">
                  <h4 className="font-medium">Current Data (preview)</h4>
                  <pre className="text-xs mt-2">{JSON.stringify(data, null, 2)}</pre>
                </div>

                <div className="p-3 border rounded max-h-56 overflow-auto">
                  <h4 className="font-medium">Activity Log</h4>
                  <ul className="text-xs mt-2 space-y-1">{log.map((l, i) => <li key={i}>• {l}</li>)}</ul>
                </div>
              </div>
            </div>

          </section>
        </main>

        <footer className="mt-6 text-sm text-slate-500">{footerText}</footer>
      </div>
    </div>
  );
}

// Small bar chart component using inline SVG (no external libs required)
function BarChart({ data = [], seriesKey = 'Sales', categoryKey = 'Region' }){
  // aggregate by categoryKey
  const agg = {};
  (data || []).forEach((r) => {
    const k = r[categoryKey] !== undefined ? String(r[categoryKey]) : 'Unknown';
    agg[k] = (agg[k] || 0) + Number(r[seriesKey] || 0);
  });
  const items = Object.entries(agg).map(([k, v]) => ({ k, v }));
  const max = Math.max(...items.map(i => i.v), 1);
  const viewBox = `0 0 ${Math.max(1, items.length) * 60} 120`;

  return (
    <div className="w-full">
      <svg viewBox={viewBox} className="w-full h-36">
        {items.map((it, idx) => {
          const x = idx * 60 + 20;
          const height = (it.v / max) * 80;
          return (
            <g key={it.k}>
              <rect x={x} y={100 - height} width={30} height={height} rx={4} fill="url(#g)" />
              <text x={x + 15} y={115} fontSize={10} textAnchor="middle">{it.k}</text>
              <text x={x + 15} y={100 - height - 6} fontSize={9} textAnchor="middle">{it.v}</text>
            </g>
          );
        })}

        <defs>
          <linearGradient id="g" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#0ea5a4" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.9" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
