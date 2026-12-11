import "server-only";

export interface AiConfig {
  configured: boolean;
  baseUrl: string;
  model: string;
  monthlyRequestLimit: number;
  monthlyCostLimit: number; // minor Rupiah (rupiah * 100)
}

export function getAiConfig(): AiConfig {
  const key = process.env.NUVORA_AI_API_KEY || process.env.OPENAI_API_KEY;
  return {
    configured: !!key,
    baseUrl: process.env.NUVORA_AI_BASE_URL || "https://api.openai.com/v1",
    model: process.env.NUVORA_AI_MODEL || "gpt-4o-mini",
    monthlyRequestLimit: Number(process.env.NUVORA_AI_MONTHLY_LIMIT || 50),
    monthlyCostLimit: Number(process.env.NUVORA_AI_COST_LIMIT || 100000),
  };
}

export function currentPeriod(): string {
  return new Date().toISOString().slice(0, 7);
}

export interface AiReply {
  text: string;
  tokensIn: number;
  tokensOut: number;
}

/** Server-side only. The API key is never exposed to the browser. */
export async function askModel(
  question: string,
  facts: string,
): Promise<AiReply> {
  const config = getAiConfig();
  const key = process.env.NUVORA_AI_API_KEY || process.env.OPENAI_API_KEY;
  if (!config.configured || !key) throw new Error("AI tidak dikonfigurasi.");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        max_tokens: 300,
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah asisten NUVORA untuk keuangan pribadi Indonesia. Jawab dalam Bahasa Indonesia, singkat, dan jelaskan perhitunganmu. Gunakan HANYA angka dan fakta yang diberikan pengguna. Jangan mengarang catatan keuangan, jangan menjanjikan imbal hasil investasi, jangan mengeksekusi transaksi, dan jangan memberikan nasihat investasi yang diatur.",
          },
          { role: "user", content: `Fakta pengguna (otorisasi lokal):\n${facts}\n\nPertanyaan: ${question}` },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Penyedia AI mengembalikan ${response.status}.`);
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Penyedia AI tidak mengembalikan jawaban.");
    return {
      text,
      tokensIn: data.usage?.prompt_tokens ?? Math.ceil((question + facts).length / 4),
      tokensOut: data.usage?.completion_tokens ?? Math.ceil(text.length / 4),
    };
  } finally {
    clearTimeout(timeout);
  }
}
