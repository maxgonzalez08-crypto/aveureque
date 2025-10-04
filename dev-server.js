import express from 'express';
import Groq from 'groq-sdk';

const app = express();
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// AI endpoint - matches Vercel serverless function
app.post('/api/ask-ai', async (req, res) => {
  try {
    const { question, financialData, language } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    // Initialize Groq client with API key from environment variable
    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY
    });

    // Create the prompt with financial context
    let promptToSend = question;
    
    if (financialData && financialData.trim()) {
      promptToSend = `User question: "${question}"\n\nUser's financial situation: ${financialData}\n\nRespond in ${language === 'es' ? 'Spanish' : language === 'ca' ? 'Catalan' : 'English'}.`;
    } else {
      promptToSend = `${question}\n\nRespond in ${language === 'es' ? 'Spanish' : language === 'ca' ? 'Catalan' : 'English'}.`;
    }

    // Create messages for Groq
    const messages = [
      {
        role: "system",
        content: `You are a helpful financial advisor assistant for a gamified financial education app called FinanQuest. 
        You help users learn about budgeting, saving, debt management, and financial literacy.
        Always provide practical, educational advice suitable for young adults and students.
        Keep responses conversational but informative. If you receive personal financial data, 
        provide specific advice based on their actual spending patterns.
        Respond in ${language === 'es' ? 'Spanish' : language === 'ca' ? 'Catalan' : 'English'}.`
      },
      {
        role: "user",
        content: promptToSend
      }
    ];

    // Call Groq API
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: messages,
      max_tokens: 1000,
      temperature: 0.7,
      stream: false
    });

    if (completion.choices && completion.choices[0] && completion.choices[0].message) {
      const response = completion.choices[0].message.content;
      return res.status(200).json({ response });
    } else {
      throw new Error('Invalid response structure from Groq API');
    }

  } catch (error) {
    console.error('AI Service Error:', error);

    // Handle specific error types
    let errorMessage = 'An error occurred while processing your request';
    let statusCode = 500;

    if (error.message?.includes('API key') || error.message?.includes('authentication')) {
      errorMessage = 'AI service is not configured properly';
      statusCode = 500;
    } else if (error.message?.includes('quota') || error.message?.includes('limit')) {
      errorMessage = 'Rate limit exceeded. Please try again later.';
      statusCode = 429;
    } else if (error.message?.includes('model')) {
      errorMessage = 'AI model is not available. Please try again later.';
      statusCode = 503;
    }

    return res.status(statusCode).json({ error: errorMessage });
  }
});

const PORT = process.env.API_PORT || 3001;
app.listen(PORT, () => {
  console.log(`Development API server running on port ${PORT}`);
});
