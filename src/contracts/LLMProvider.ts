export type LLMProvider = {
  chatCompletion: (payload: { message: string }) => any;
};
