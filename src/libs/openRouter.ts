import { LLMProvider } from "../contracts/LLMProvider";
import { readFile } from "./readFile";

import OpenAI from "openai";

export class OpenRouter implements LLMProvider {
  private openai;
  private microCommunityContext;

  constructor() {
    this.openai = new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: process.env.OPEN_ROUTER_KEY,
    });
    this.microCommunityContext = readFile(
      "../../llm_contexts/microCommunityContext.md"
    ).trim();
  }

  public async chatCompletion({
    message,
  }: any): Promise<{ success: boolean; content?: string | null }> {
    const prompt = `
    Com base no texto fornecido abaixo como contexto, responda a pergunta de forma clara e precisa em português do Brasil.
  
    CONTEXTO:
    ${this.microCommunityContext}

    PERGUNTA:
    ${message}

    INSTRUÇÕES:
    - Use apenas informações contidas no contexto enviado;
    - Se a resposta não for encontrada no contexto, apenas responda que não possui informações suficientes para responder;
    - Seja objetivo;
    - Mantenha um tom educativo e profissional;
    - Cite trechos relevantes do contexto se apropriado;
    - Se for citar o contexto, utilize o temo "conteúdo da documentação";
  `.trim();

    try {
      const completion = await this.openai.chat.completions.create({
        model: "deepseek/deepseek-chat-v3.1:free",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      });
      return { success: true, content: completion.choices[0].message.content };
    } catch (e) {
      console.error(e);
      return { success: false };
    }
  }
}
