import { LLMProvider } from "../contracts/LLMProvider";
import { WhatsappProvider } from "../contracts/WhatsappProvider";

import { Queue, Worker } from "bullmq";

export class BullMQ {
  private queue;
  private worker;
  private llmProvider;
  private whatsapp;

  constructor(_llmProvider: LLMProvider, _whatsapp: WhatsappProvider) {
    this.llmProvider = _llmProvider;
    this.whatsapp = _whatsapp;

    this.queue = new Queue("ask_ai_queue", {
      connection: {
        host: "localhost",
        port: 6379,
        password: process.env.REDIS_PASSWORD,
      },
    });
    this.worker = new Worker(
      "ask_ai_queue",
      async (job) => {
        const { message, reply_to } = job.data;

        const { success, content } =
          await this.llmProvider.getSupportChatCompletion({
            message,
          });

        if (!success || !content) {
          // console.error("Unable to generate Open Router response");
          throw new Error("Unable to generate Open Router response");
        }

        const response = await this.whatsapp.sendMessage({
          message: content,
          reply_to,
        });

        if (!response.success) {
          // console.error("response: ", response.error);
          throw new Error(response.error);
        }

        console.log("My Job: ", job.data);
      },
      {
        connection: {
          host: "localhost",
          port: 6379,
          password: process.env.REDIS_PASSWORD,
        },
      }
    );

    this.worker.on("completed", (job) => {
      console.log(`Job ${job.id} has completed!`);
      console.log("Has failed? ", job.isFailed);
    });

    this.worker.on("failed", async (job, err) => {
      console.log(`Job ${job?.id} has failed with ${err.message}`);
      const response = await this.whatsapp.sendMessage({
        message: "Não foi possível gerar a sua resposta.",
        reply_to: job?.data.reply_to,
      });

      if (!response.success) {
        console.error("Unable to send message in error handling");
      }
    });
  }

  public async insertJob(payload: { message: string; reply_to: string }) {
    await this.queue.add(
      "ask_ai_job",
      { ...payload },
      {
        attempts: 3,
        backoff: {
          type: "fixed",
          delay: 1000,
        },
        removeOnFail: true,
      }
    );
  }
}
