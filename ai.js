// Narración con Gemini. Si no hay clave o falla, se usan textos locales (el juego sigue funcionando).
// Solo se envían el resumen de la partida y los últimos turnos, para gastar pocos tokens.

const API = "https://generativelanguage.googleapis.com/v1beta";

export async function narrate({ apiKey, model, summary, recent, instruction }) {
  if (!apiKey) return null;
  const body = {
    systemInstruction: { parts: [{ text:
      "Eres el narrador de RoleAiWord, un RPG de fantasía con humor ligero. Responde en español, máximo 120 palabras, " +
      "sin reglas nuevas ni resultados de combate (esos los decide el juego). Usa los datos que te dan como verdad. " +
      "Devuelve SOLO JSON: {\"text\": \"...\", \"choices\": [\"...\", \"...\"]}. Las opciones son 2 o 3 frases cortas." }] },
    contents: [{ role: "user", parts: [{ text: `Resumen de la partida: ${summary}\nÚltimos turnos: ${recent}\nInstrucción: ${instruction}` }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.9, maxOutputTokens: 400 },
  };
  try {
    const r = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    });
    if (!r.ok) return null;
    const data = await r.json();
    // Sin encadenamiento opcional (?.) para que el módulo cargue también en
    // Safari anterior a 13.4 (el ?= en un módulo ES aborta TODO el juego).
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content
      && data.candidates[0].content.parts && data.candidates[0].content.parts[0]
      ? data.candidates[0].content.parts[0].text : null;
    const parsed = JSON.parse(String(txt).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
    if (!parsed.text) return null;
    return { text: String(parsed.text).slice(0, 800), choices: (parsed.choices || []).slice(0, 3).map(String) };
  } catch {
    return null;
  }
}

export async function summarize({ apiKey, model, previous, events }) {
  if (!apiKey) return null;
  const prompt = `Resume la partida en 8 líneas como máximo, en español, conservando nombres, facciones y decisiones clave.\nResumen anterior: ${previous || "ninguno"}\nSucesos nuevos: ${events}`;
  try {
    const r = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 300 } }),
    });
    if (!r.ok) return null;
    const data = await r.json();
    const t = data && data.candidates && data.candidates[0] && data.candidates[0].content
      && data.candidates[0].content.parts && data.candidates[0].content.parts[0]
      ? data.candidates[0].content.parts[0].text : null;
    return (t || "").slice(0, 1200) || null;
  } catch {
    return null;
  }
}
