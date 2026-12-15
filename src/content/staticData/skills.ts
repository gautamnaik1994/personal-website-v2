import { Skill } from '@/types';
import siteMetadata from './siteMetaData';

export const skills: Skill[] = [
  {
    title: 'AI, ML & Analytics',
    tagline:
      'End-to-end statistical modeling, deep learning & multi-agent LLM systems',
    badge: `${siteMetadata.totalAIMLExperience}+ Yrs AI/ML`,
    accent: `#4facfe`,
    value: 90,
    publish: true,
    details: [
      {
        key: 'AI & ML Expertise',
        value: [
          'Supervised & Unsupervised Learning',
          'Time Series Forecasting',
          'Recommender Systems',
          'Deep Learning',
          'NLP',
          'Business Intelligence',
        ],
      },
      {
        key: 'Gen AI & Agents',
        value: [
          'Agent Development',
          'Multi-Agent Systems',
          'RAG & Vector Databases',
          'LLM Fine-tuning',
          'Copilot Studio',
        ],
      },
      {
        key: 'Tech Stack',
        value: [
          'Python',
          'PyTorch',
          'Scikit-learn',
          'Pandas',
          'SparkML',
          'OpenAI',
          'AWS Bedrock',
          'Azure Foundry',
        ],
      },
    ],
    impact:
      '+15% e-commerce profit via forecasting • -70% bounce rate via PyTorch summarization',
    appliedIn: [
      {
        label: 'Sales Forecasting (14% MAPE)',
        href: '/blog/sales-forecasting',
      },
      { label: 'Gemma 3 Medical Fine-Tuning', href: '/blog/llm-fine-tuning' },
      { label: 'Enterprise Teams/Copilot Agents' },
    ],
  },
  {
    title: 'MLOps & Cloud',
    tagline:
      'Automated ETL pipelines, model lifecycle tracking & serverless cloud architecture',
    badge: 'AWS & Azure Cloud',
    accent: `#43e97b`,
    value: 80,
    publish: true,
    details: [
      {
        key: 'Expertise',
        value: [
          'Cloud Architecture',
          'Serverless Computing',
          'Model Deployment',
          'ETL & Data Pipelines',
          'Experiment Tracking',
          'CI/CD',
        ],
      },
      {
        key: 'Cloud & MLOps Tools',
        value: [
          'AWS CDK',
          'AWS Lambda',
          'AWS SageMaker',

          'Azure Foundry',
          'Docker',
          'MLflow',
          'Airflow',
        ],
      },
      {
        key: 'Data Engineering',
        value: ['PySpark', 'Web Scraping', 'Puppeteer', 'Data Cleaning'],
      },
    ],
    impact:
      'Zero-downtime serverless execution & automated retraining workflows',
    appliedIn: [
      {
        label: 'Automated Trading System',
        href: '/blog/automated-trading-system',
      },
      { label: 'SageMaker Gemma 3 Deployment', href: '/blog/llm-fine-tuning' },
    ],
  },
  {
    title: 'Fullstack Dev',
    tagline:
      'Event-driven microservices, interactive analytics dashboards & agentic web apps',
    badge: `${siteMetadata.totalSoftwareEngineeringExperience}+ Yrs Engineering`,
    accent: `#f7b71d`,
    value: 80,
    publish: true,
    details: [
      {
        key: 'Expertise',
        value: [
          'API Design',
          'Microservices Architecture',
          'Serverless Applications',
          'Fullstack Web Development',
          'Game Development',
        ],
      },
      {
        key: 'Technologies',
        value: [
          'Python',
          'FastAPI',
          'TypeScript',
          'ReactJS',
          'NextJS',
          'Node.js',
          'Streamlit',
          'Unity 3D (C#)',
        ],
      },
      {
        key: 'Databases',
        value: ['DynamoDB', 'PostgreSQL', 'MongoDB', 'CosmosDB'],
      },
    ],
    impact:
      '-60% to -80% turnaround time across enterprise workflow & recruitment apps',
    appliedIn: [
      { label: 'Retail Store Layout Simulator', href: '/blog/store-simulator' },
      {
        label: 'Automated Trading Dashboard',
        href: '/blog/automated-trading-system',
      },
      { label: 'SOW & CV GenAI Apps' },
    ],
  },
];

export default skills;
