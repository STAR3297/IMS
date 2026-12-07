# IMS Deployment Guide

This guide will help you deploy the IMS application to free hosting services.

## Prerequisites
- GitHub account
- Render account (free)
- Vercel account (free)

## Deployment Steps

### 1. Create GitHub Repository
1. Go to GitHub and create a new repository
2. Upload your project files to the repository
3. Make sure to exclude node_modules and database files (already in .gitignore)

### 2. Deploy Backend to Render
1. Go to [render.com](https://render.com) and sign up/login
2. Click "New +" and select "Web Service"
3. Connect your GitHub repository
4. Configure:
   - **Name**: ims-backend
   - **Region**: Choose closest to you
   - **Branch**: main
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `node server/index.js`
5. In "Advanced", add environment variable:
   - `NODE_ENV`: `production`
6. In "Disk", add persistent disk:
   - **Name**: data
   - **Mount Path**: `/opt/render/project/server`
   - **Size**: 1 GB
7. Click "Create Web Service"
8. Wait for deployment to complete
9. Copy the backend URL (e.g., `https://ims-backend.onrender.com`)

### 3. Deploy Frontend to Vercel
1. Go to [vercel.com](https://vercel.com) and sign up/login
2. Click "Add New Project"
3. Import your GitHub repository
4. Configure:
   - **Framework Preset**: Vite
   - **Root Directory**: `client`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
5. Add environment variable:
   - `VITE_API_URL`: Your Render backend URL (e.g., `https://ims-backend.onrender.com/api`)
6. Click "Deploy"
7. Wait for deployment to complete
8. Copy the frontend URL

### 4. Update Frontend API Configuration
The frontend needs to use the production API URL when deployed. The application should automatically detect if it's running in production and use the correct API URL.

### 5. Test the Deployment
1. Visit your Vercel frontend URL
2. Test all features:
   - Adding products
   - Scanning barcodes
   - Making sales
   - Exporting to Excel
   - Viewing reports

## Important Notes

### Database Persistence
- Render provides 1 GB persistent disk for free
- Your SQLite database will be stored at `/opt/render/project/server/inventory.db`
- Data will persist across deployments

### Free Tier Limitations
- **Render**: Free tier spins down after 15 minutes of inactivity (cold start ~30 seconds)
- **Vercel**: No limitations for personal projects
- **Database**: SQLite is suitable for small to medium usage

### Custom Domain
- Both Render and Vercel support custom domains
- You can add your own domain name for free

### Backup
- Regularly backup your SQLite database from Render
- Download the database file from Render's disk storage

## Troubleshooting

### Backend not responding
- Check Render dashboard for deployment logs
- Ensure the disk is properly mounted
- Verify environment variables are set correctly

### Frontend can't connect to backend
- Check CORS configuration in server/index.js
- Verify API URL is correct in environment variables
- Ensure backend is deployed and running

### Database issues
- Check disk storage in Render dashboard
- Verify database file exists and has correct permissions
- Check database migration scripts ran successfully
