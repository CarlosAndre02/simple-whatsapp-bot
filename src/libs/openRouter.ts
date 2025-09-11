import { LLMProvider } from "../contracts/LLMProvider";
import { readFile } from "./readFile";

import OpenAI from "openai";

export class OpenRouter implements LLMProvider {
  private openai;
  private microCommunityContext;
  private model;

  constructor() {
    this.openai = new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: process.env.OPEN_ROUTER_KEY,
    });
    this.microCommunityContext = readFile(
      "../../llm_contexts/microCommunityContext.md"
    ).trim();
    this.model = "moonshotai/kimi-k2:free";
  }

  public async getSupportChatCompletion({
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
        model: this.model,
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

  public async getSubscriptionsDetailed(
    data: {
      subscription: string;
      description: string | null;
      price: string | null;
    }[]
  ) {
    let dataObjectify: Record<string, any> = {};
    data.forEach((value, index) => {
      dataObjectify["product " + index + 1] = value;
    });
    const dataParsed = JSON.stringify(dataObjectify);
    console.log("data na funcao: ", dataParsed);

    // return;
    const prompt = `
    Com base no conteúdo fornecido abaixo, em formato json, como contexto, crie uma descrição de forma clara e concisa em português do Brasil.
  
    CONTEXTO:
    ${dataParsed}

    INSTRUÇÕES:
    - Valores são em reais brasil;
    - Use apenas informações contidas no contexto enviado;
    - Seja objetivo;
    - Mantenha um tom educativo e profissional;
  `.trim();

    try {
      const completion = await this.openai.chat.completions.create({
        model: this.model,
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

  public async getSubscriptionInJson(message: string) {
    // return;
    const prompt = `
    Com base na mensagem fornecida abaixo e no Json dado como contexto, defina qual subscription foi escolhida e retorne no formato JSON desejado.
    
    MENSAGEM:
    ${message}
    
    CONTEXTO:
    {
      "product 01":{"id":3,"subscription":"Starter Plan","description":"Plano inicial com recursos básicos","price":"$20.00","priceId":"price_1S5u9x4c7AtZ4haFev6QLZx4"},
      "product 11":{"id":4,"subscription":"Premium Plan","description":"Plano premium com todos recursos liberados","price":"$80.00","priceId":"price_1S5u9y4c7AtZ4haFTfCCaMPB"}
      }
      
      INSTRUÇÕES:
      - Use apenas informações contidas no contexto enviado;
      - Se a mensagem não tiver relação com o contexto, retorne o campo relavante do JSON como nulo.
      - O campo subscription deve ter apenas o valor "Starter", "Premium" ou nulo;
      `.trim();

    try {
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "subscriptions",
            strict: true,
            schema: {
              type: "object",
              properties: {
                subscription: {
                  type: "string",
                  description: "Subscription chose by user",
                },
              },
              required: ["subscription"],
              additionalProperties: false,
            },
          },
        },
      });

      return { success: true, content: completion.choices[0].message.content };
    } catch (e) {
      console.error(e);
      return { success: false };
    }
  }
}
