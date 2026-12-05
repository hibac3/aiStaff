# Personal Staff AI

An AI-assisted personal staff management system designed to simplify everyday administrative tasks, task tracking, scheduling, and follow-up management through a unified dashboard.

## 1. Project Overview

Personal Staff AI is a web-based staff management application that helps users organize their daily activities from one place.

The application provides a centralized workspace where users can manage tasks, schedule events, track follow-ups, and access an assistant through a simple conversational interface.

The main objective is to reduce manual administrative work and improve productivity through intelligent task handling.

## 2. Key Features

- **Dashboard:** Displays an overview of tasks, completed activities, pending tasks, and upcoming events.
- **AI Assistant:** Accepts natural-language requests and identifies the appropriate action.
- **Task Management:** Supports creating and viewing tasks.
- **Calendar Management:** Supports scheduling and managing events.
- **Email Management:** Includes an interface and functionality for unread email summaries.
- **Follow-up Management:** Helps organize reminders and follow-up activities.
- **Database Integration:** Uses MongoDB to store application data.

## 3. Technology Stack

### Frontend
- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- React Router
- TanStack Query
- Recharts
- Lucide React

### Backend
- Python 3.13
- FastAPI
- Uvicorn
- Pydantic
- Motor
- PyMongo
- Python-dotenv

### Database
- MongoDB Atlas

## 4. AI Tools, Models and Implementation

### AI Implementation

The current prototype uses a rule-based natural-language processing approach.

The assistant identifies user requests using keyword-based intent detection and maps them to predefined application actions.

Supported actions include:
- Creating tasks
- Scheduling events
- Creating follow-ups
- Listing pending tasks
- Summarizing unread emails

### AI Models

No external generative AI model or trained machine-learning model is currently integrated into this prototype.

The assistant uses predefined rules and application logic to process requests.

### AI Tools

The project is structured to support future integration with generative AI services and more advanced language models.

**Important:** The current implementation should be described as a rule-based AI assistant rather than an LLM-powered assistant.

## 5. Project Structure

```text
aiStaff/
│
├── backend/
│   ├── server.py
│   ├── lib/
│   │   ├── db.py
│   │   └── dates.py
│   ├── models/
│   │   └── staff.py
│   ├── routers/
│   │   └── staff.py
│   ├── requirements.txt
│   └── venv/
│
├── frontent/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   └── pages/
│   ├── package.json
│   └── vite.config.ts
│
├── memory/
├── tests/
├── test_reports/
├── .env
└── README.md
```

## 6. Installation and Setup

### Prerequisites

Install the following:

- Python 3.13
- Node.js and npm
- MongoDB Atlas account
- Visual Studio Code (recommended)

### Step 1: Clone or Download the Project

Open a terminal in the project directory.

### Step 2: Configure Environment Variables

Create a `.env` file in the project root directory.

Add your MongoDB configuration:

```env
MONGO_URL=your_mongodb_connection_string
DB_NAME=ai_staff
```

Replace the placeholder with your own MongoDB connection string.

Never upload your actual `.env` file or database credentials to a public repository.

### Step 3: Set Up the Backend

Open a terminal:

```powershell
cd backend
```

Create a virtual environment:

```powershell
python -m venv venv
```

Activate it:

```powershell
.\venv\Scripts\Activate.ps1
```

Install the backend dependencies:

```powershell
python -m pip install python-dotenv motor pymongo
python -m pip install fastapi uvicorn
python -m pip install pydantic email-validator python-multipart
python -m pip install tzdata
```

Start the backend server:

```powershell
python -m uvicorn server:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### Step 4: Set Up the Frontend

Open a second terminal:

```powershell
cd frontent
```

Install dependencies:

```powershell
npm install
```

Start the frontend:

```powershell
npm run dev
```

Open the local URL displayed in the terminal. The current Vite configuration uses port 3000.

```text
http://localhost:3000
```

## 7. Running the Complete Application

To run the application, keep two terminals open:

| Terminal | Component | Command |
|---|---|---|
| Terminal 1 | Backend | `python -m uvicorn server:app --reload` |
| Terminal 2 | Frontend | `npm run dev` |

Both servers must remain running while using the application.

## 8. Future Enhancements

- Integrate an LLM for more flexible natural-language conversations.
- Add advanced task prioritization and recommendations.
- Integrate real email services.
- Improve calendar synchronization.
- Add authentication and role-based access.
- Introduce intelligent reminders and notifications.
- Improve reporting and productivity analytics.

## 9. Project Status

**Current Status: Working Prototype**

The project includes a React frontend, FastAPI backend, MongoDB integration, and a basic rule-based assistant.

Some features may require additional testing and integration before production deployment.

## 10. Conclusion

Personal Staff AI aims to make everyday staff and administrative management simpler by combining task management, scheduling, follow-ups, and an assistant in a single application.

The prototype demonstrates how AI-oriented application logic and modern web technologies can be combined to build a productivity-focused management solution.