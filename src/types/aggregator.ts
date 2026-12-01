export interface Aggregator {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface CreateAggregatorPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
}