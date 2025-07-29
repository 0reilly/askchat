const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27018/askchat')
  .then(() => {
    console.log('Connected to MongoDB');
    
    // Define Ad schema inline
    const AdSchema = new mongoose.Schema({
      title: String,
      description: String,
      url: String,
      imageUrl: String,
      company: String,
      contactEmail: String,
      keywords: [String],
      categories: [String],
      budget: Number,
      costPerView: Number,
      isActive: { type: Boolean, default: true },
      impressions: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      conversions: { type: Number, default: 0 },
      totalSpent: { type: Number, default: 0 },
      targetAudience: String,
      excludeKeywords: [String],
      startDate: Date,
      endDate: Date,
      createdAt: { type: Date, default: Date.now },
      updatedAt: { type: Date, default: Date.now },
      isPaid: { type: Boolean, default: true },
      paymentStatus: { type: String, default: 'paid' }
    });
    
    const Ad = mongoose.model('Ad', AdSchema);
    
    // Sample ads
    const sampleAds = [
      {
        title: 'CodeCraft Pro - Advanced Code Editor',
        description: 'Boost your coding productivity with AI-powered suggestions, smart autocomplete, and collaborative features.',
        url: 'https://codecraft.dev',
        imageUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400',
        company: 'CodeCraft Technologies',
        contactEmail: 'ads@codecraft.dev',
        keywords: ['programming', 'code', 'editor', 'development', 'ai', 'productivity'],
        categories: ['tech'],
        budget: 50000, // $500
        costPerView: 10, // $0.10
        targetAudience: 'Software developers and programmers looking for advanced coding tools',
        startDate: new Date(),
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      },
      {
        title: 'DataViz Master - Beautiful Charts & Dashboards',
        description: 'Create stunning data visualizations and interactive dashboards with our drag-and-drop interface.',
        url: 'https://datavizmaster.com',
        imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400',
        company: 'DataViz Solutions',
        contactEmail: 'marketing@datavizmaster.com',
        keywords: ['data', 'visualization', 'charts', 'dashboard', 'analytics', 'business'],
        categories: ['business', 'tech'],
        budget: 30000, // $300
        costPerView: 8, // $0.08
        targetAudience: 'Data analysts, business intelligence professionals, and decision makers',
        startDate: new Date(),
        endDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000) // 45 days
      },
      {
        title: 'DesignFlow - UI/UX Design System',
        description: 'Streamline your design workflow with our comprehensive component library and design tokens.',
        url: 'https://designflow.studio',
        imageUrl: 'https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=400',
        company: 'DesignFlow Studio',
        contactEmail: 'hello@designflow.studio',
        keywords: ['design', 'ui', 'ux', 'components', 'figma', 'prototype'],
        categories: ['design'],
        budget: 25000, // $250
        costPerView: 12, // $0.12
        targetAudience: 'UI/UX designers, product designers, and design teams',
        startDate: new Date(),
        endDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) // 60 days
      },
      {
        title: 'LearnTech Academy - Master Programming',
        description: 'Learn programming from industry experts with hands-on projects and personalized mentorship.',
        url: 'https://learntech.academy',
        imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400',
        company: 'LearnTech Academy',
        contactEmail: 'partnerships@learntech.academy',
        keywords: ['education', 'programming', 'courses', 'learning', 'tutorial', 'coding'],
        categories: ['education', 'tech'],
        budget: 40000, // $400
        costPerView: 6, // $0.06
        targetAudience: 'Aspiring programmers, career changers, and students',
        startDate: new Date(),
        endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) // 90 days
      },
      {
        title: 'CloudScale Infrastructure - Serverless Made Simple',
        description: 'Deploy and scale your applications effortlessly with our managed serverless platform.',
        url: 'https://cloudscale.io',
        imageUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400',
        company: 'CloudScale Technologies',
        contactEmail: 'sales@cloudscale.io',
        keywords: ['cloud', 'serverless', 'infrastructure', 'deployment', 'scaling', 'devops'],
        categories: ['tech', 'business'],
        budget: 75000, // $750
        costPerView: 15, // $0.15
        targetAudience: 'DevOps engineers, backend developers, and CTOs',
        startDate: new Date(),
        endDate: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000) // 120 days
      }
    ];
    
    // Insert sample ads
    return Ad.insertMany(sampleAds);
  })
  .then((result) => {
    console.log(`Successfully created ${result.length} sample ads`);
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  }); 