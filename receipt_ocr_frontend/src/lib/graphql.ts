import { createClient } from 'graphql-ws';

const GRAPHQL_ENDPOINT = 'http://localhost:3000/graphql';
const WS_ENDPOINT = 'ws://localhost:3000/graphql';

// GraphQL client for HTTP requests
export class GraphQLClient {
  private endpoint: string;
  private token: string | null = null;

  constructor(endpoint: string = GRAPHQL_ENDPOINT) {
    this.endpoint = endpoint;
    
    // Get token from localStorage if available
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('accessToken');
    }
  }

  setToken(token: string) {
    this.token = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('accessToken', token);
    }
  }

  clearToken() {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('accessToken');
    }
  }

  async request<T = any>(query: string, variables?: any): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query,
        variables,
      }),
    });

    const result = await response.json();

    if (result.errors) {
      throw new Error(result.errors[0]?.message || 'GraphQL Error');
    }

    return result.data;
  }

  async uploadFile<T = any>(query: string, file: File, variables?: any): Promise<T> {
    const formData = new FormData();
    
    const operations = JSON.stringify({
      query,
      variables: {
        ...variables,
        file: null,
      },
    });
    
    const map = JSON.stringify({
      0: ['variables.file'],
    });

    formData.append('operations', operations);
    formData.append('map', map);
    formData.append('0', file);

    const headers: HeadersInit = {
      "x-apollo-operation-name": "uploadFile",
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers,
      body: formData,
    });

    const result = await response.json();

    if (result.errors) {
      throw new Error(result.errors[0]?.message || 'GraphQL Error');
    }

    return result.data;
  }
}

// WebSocket client for subscriptions
export class GraphQLSubscriptionClient {
  private client: any;
  private token: string | null = null;

  constructor(endpoint: string = WS_ENDPOINT) {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('accessToken');
      
      this.client = createClient({
        url: endpoint,
        connectionParams: () => ({
          authorization: this.token ? `Bearer ${this.token}` : '',
        }),
      });
    }
  }

  setToken(token: string) {
    this.token = token;
    // Recreate client with new token
    if (typeof window !== 'undefined') {
      this.client = createClient({
        url: WS_ENDPOINT,
        connectionParams: () => ({
          authorization: `Bearer ${token}`,
        }),
      });
    }
  }

  subscribe(query: string, variables?: any) {
    if (!this.client) {
      throw new Error('WebSocket client not available');
    }

    return this.client.iterate({
      query,
      variables,
    });
  }

  dispose() {
    if (this.client) {
      this.client.dispose();
    }
  }
}

// Singleton instances
export const graphqlClient = new GraphQLClient();
export const subscriptionClient = new GraphQLSubscriptionClient();
