# simple-whatsapp-bot

A WhatsApp bot powered by Express.js and TypeScript that integrates with WAHA API, OpenRouter AI, and Stripe payments.

## Features

### 🤖 WhatsApp Integration

- **WAHA API Integration**: Send and receive WhatsApp messages via WAHA (WhatsApp HTTP API)
- **Message Processing**: Handle incoming messages with webhook support
- **Auto-reply System**: Respond to specific commands (`!hello`, `!ask`)
- **Message Threading**: Reply to specific messages maintaining conversation context

### 🧠 AI-Powered Responses

- **OpenRouter Integration**: Connect to multiple AI models via OpenRouter API
- **Context-Aware Responses**: AI responses based on predefined documentation context
- **Asynchronous Processing**: Queue-based AI response generation using BullMQ
- **Error Handling**: Robust error handling for AI service failures

### 💳 Payment Processing

- **Stripe Integration**: Complete payment processing with Stripe Checkout
- **Product Catalog**: Sample product pages with checkout functionality
- **Success/Cancel Pages**: User-friendly payment flow completion pages

### 🏗️ Architecture & Infrastructure

- **Express.js Server**: RESTful API with TypeScript
- **Redis Queue System**: Background job processing with BullMQ
- **Docker Support**: Complete containerization with Docker Compose
- **Environment Configuration**: Flexible environment variable management
- **Health Monitoring**: Built-in health check endpoints

## Installation

### Prerequisites

- Node.js (v18 or higher)
- Docker and Docker Compose
- Redis server (or use Docker)

### Setup

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Create `.env` file with required environment variables (see Environment Variables section)

4. Start infrastructure services:

```bash
docker-compose up -d
```

## Development

```bash
npm run dev
```

## Build and Run

```bash
npm run build
npm start
```

## Docker Deployment

The project includes a complete Docker Compose setup with:

- **WAHA Service**: WhatsApp HTTP API server
- **Redis**: Queue system for background processing

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## Usage

### WhatsApp Bot Commands

Once the bot is running and connected to WhatsApp:

- **`!hello`** - Bot responds with a greeting message
- **`!ask <question>`** - Ask the AI a question (processed asynchronously)

### Example Interactions

```
User: !hello
Bot: Hello world from reply message (2024-01-15T10:30:00.000Z)

User: !ask What are micro communities?
Bot: [AI-generated response based on the predefined context]
```

### Direct API Usage

```bash
# Send a message via API
curl -X POST http://localhost:3000/send-message \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello from API"}'

# Ask AI directly
curl -X POST http://localhost:3000/ask-ai \
  -H "Content-Type: application/json" \
  -d '{"message": "What is a micro community?"}'
```

## Available Endpoints

### Core API

- `GET /` - Returns "Hello World" message
- `GET /health` - Health check endpoint

### WhatsApp Integration

- `POST /send-message` - Send WhatsApp message via WAHA API
- `POST /receive-message` - Webhook endpoint for incoming WhatsApp messages

### AI Services

- `POST /ask-ai` - Direct AI chat completion endpoint

### Payment Processing

- `POST /create-checkout-session` - Create Stripe checkout session
- `GET /checkout.html` - Product checkout page
- `GET /success.html` - Payment success page
- `GET /cancel.html` - Payment cancellation page

## Environment Variables

### Core Configuration

- `PORT` - Server port (defaults to 3000)

### WhatsApp (WAHA API)

- `WAHA_BASE_URL` - WAHA API base URL
- `WAHA_MY_API_KEY` - WAHA API authentication key
- `PHONE_NUMBER` - WhatsApp phone number for bot

### AI Services

- `OPEN_ROUTER_KEY` - OpenRouter API key for AI model access

### Payment Processing

- `STRIPE_SECRET_KEY` - Stripe secret key for payment processing

### Infrastructure

- `REDIS_PASSWORD` - Redis password for queue system

## Scripts

- `npm run dev` - Start development server with ts-node
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm run clean` - Remove build directory
