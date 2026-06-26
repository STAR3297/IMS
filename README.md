# Dress Shop — Ladies Dress Inventory & Sales

A barcode-driven inventory system built for a ladies dress shop. Scan barcodes to add stock, sell dresses at the counter, and track profit automatically.

## Features

- **Barcode scanning** — Works with any USB barcode scanner (scanners act as a keyboard)
- **Scan to Add Stock** — Scan existing barcodes to add quantity, or register new dresses on first scan
- **Point of Sale** — Scan to sell; inventory decrements and profit is calculated instantly
- **Dress details** — Name, brand, size, color, type (Casual, Party, Evening, etc.)
- **Cost & sell price** — Profit = sell price − cost price, tracked per sale
- **Sales report** — Filter by today, week, month, or all time
- **Low stock alerts** — Dashboard highlights dresses running low

## Quick Start

```bash
npm install
npm install --prefix client
npm run dev
```

- **App:** http://localhost:5173
- **API:** http://localhost:3001/api

## Daily Workflow

### 1. Receiving new dresses
1. Go to **Scan to Add**
2. Scan the barcode on the dress tag
3. **If new:** Fill in dress name, size, color, cost price, sell price → Register
4. **If existing:** Stock increases by 1 automatically

### 2. Selling at the counter
1. Go to **Point of Sale** (opens by default)
2. Scan the dress barcode
3. Sale is recorded, stock decreases, profit is shown on screen

### 3. Checking performance
- **Dashboard** — Today's profit, low stock, recent sales
- **Sales Report** — Full history with revenue and profit breakdown

### Barcode scanning (camera or manual)
- **Camera scan** — Use your laptop webcam (allow camera permission when prompted)
- **Type barcode** — Enter the barcode number manually if the camera can't read the label
- **USB scanner** — Still supported on the "Type barcode" tab (scanner acts as keyboard)

Point the dress tag barcode inside the on-screen box. Good lighting helps the camera read labels.

## Data Storage

SQLite database: `server/inventory.db`

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/products/receive` | Scan to add stock or register new dress |
| GET | `/api/products/barcode/:code` | Look up dress by barcode |
| POST | `/api/sales` | Record a sale by barcode |
| GET | `/api/sales` | Sales history with profit summary |
| GET | `/api/dashboard` | Dashboard stats |
