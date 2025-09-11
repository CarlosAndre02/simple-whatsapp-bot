export type LLMProvider = {
  getSupportChatCompletion: (payload: { message: string }) => any;
  getSubscriptionsDetailed: (
    data: {
      subscription: string;
      description: string;
      price: string;
    }[]
  ) => any;
};
