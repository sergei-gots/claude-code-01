# New Feature - Pages - fixes

## Goal

Transform the existing dashboard page into a polished expense tracker dashboard.

Requirements:

Layout:

- left sidebar occupying approximately 25% width
- main content area
- responsive design

Sidebar:

- user profile card with name and email
- navigation links:
  - Transactions
  - Categories

Main area:

- page title: Expense Tracker Dashboard
- summary cards:
  - Expense
  - Income
  - Balance
- recent transactions section
- pagination controls

Use Tailwind CSS.
Reuse existing components.
Do not change backend logic.

The result should look like a production financial dashboard, not a raw data table.

Fix transaction pagination:

- add size query parameter
- default size = 10
- return metadata
