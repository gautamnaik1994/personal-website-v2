import { Skill } from '@/types';
import siteMetadata from './siteMetaData';

export const skills: Skill[] = [
  {
    title: 'AI, ML & Analytics',
    accent: `#4facfe`,
    value: 70,
    publish: true,
    details: [
      {
        key: 'Capabilities',
        value: [
          'Supervised & Unsupervised Learning',
          'Time Series Forecasting',
          'Recommender Systems',
          'Deep Learning & NLP',
          'Business Intelligence',
          'Multi-Agent AI',
          'RAG & Vector Databases',
          'LLM Fine-tuning',
        ],
      },
      {
        key: 'Stack & Data',
        value: [
          'Python',
          'PyTorch',
          'Scikit-learn',
          'Pandas',
          'SparkML',
          'OpenAI',
          'AWS Bedrock',
          'Azure Foundry',
          'Copilot Studio',
        ],
      },
    ],
    appliedIn: [
      {
        label: 'Sales Forecasting',
        href: '/blog/sales-forecasting',
        linkType: 'internal',
      },
      {
        label: 'Gemma 3 Medical Fine-Tuning',
        href: '/blog/llm-fine-tuning',
        linkType: 'internal',
      },

      // { label: 'Enterprise Teams/Copilot Agents' },
    ],
  },
  {
    title: 'MLOps & Cloud',
    accent: `#43e97b`,
    value: 70,
    publish: true,
    details: [
      {
        key: 'Capabilities',
        value: [
          'Cloud Architecture & Serverless',
          'Model Deployment & CI/CD',
          'ETL & Data Pipelines',
          'Experiment Tracking',
          'Web Scraping & Data Cleaning',
        ],
      },
      {
        key: 'Stack & Data',
        value: [
          'AWS CDK',
          'AWS Lambda',
          'AWS SageMaker',
          'Azure Foundry',
          'Docker',
          'MLflow',
          'Airflow',
          'PySpark',
          'Puppeteer',
        ],
      },
    ],

    appliedIn: [
      {
        label: 'Automated Trading System',
        href: '/blog/automated-trading-system',
        linkType: 'internal',
      },
      {
        label: 'SageMaker Gemma 3 Deployment',
        href: '/blog/llm-fine-tuning',
        linkType: 'internal',
      },
    ],
  },
  {
    title: 'Fullstack Dev',

    accent: `#f7b71d`,
    value: 70,
    publish: true,
    details: [
      {
        key: 'Capabilities',
        value: [
          'API & Microservices Architecture',
          'Serverless Applications',
          'Fullstack Web Development',
          'Interactive Analytics Dashboards',
          'Game Development',
        ],
      },
      {
        key: 'Stack & Data',
        value: [
          'Python',
          'FastAPI',
          'TypeScript',
          'ReactJS',
          'NextJS',
          'Node.js',
          'Streamlit',
          'Unity 3D (C#)',
          'DynamoDB',
          'PostgreSQL',
          'MongoDB',
          'CosmosDB',
        ],
      },
    ],

    appliedIn: [
      {
        label: 'Retail Store Layout Simulator',
        href: '/blog/store-simulator',
        linkType: 'internal',
      },
      {
        label: 'Automated Trading System',
        href: '/blog/automated-trading-system',
        linkType: 'internal',
      },
      // { label: 'SOW & CV GenAI Apps' },
    ],
  },
];

export default skills;
