# Frappe Bench - Full Source Code

This directory contains the source code for the Anusharan HR Management project.

## Included Applications

- Frappe Framework v16
- ERPNext v16
- HRMS v16
- Anusharan HR Custom

## Included Bench Files

- Procfile
- apps.txt
- patches.txt

## Excluded Files

The following files are intentionally excluded:

- Python virtual environment (env)
- Site configuration and private data (sites)
- Database files and backups
- Logs and runtime files
- Nested Git metadata
- Generated caches and compiled Python files
- Sensitive test configuration files

## Setup Overview

1. Install the prerequisites required by Frappe Bench.
2. Install Bench CLI.
3. Initialize a compatible Frappe v16 bench.
4. Obtain the required application source code.
5. Create a new site with your own credentials.
6. Install ERPNext, HRMS, and Anusharan HR Custom.
7. Run database migrations and build assets.
8. Start the bench for development.

Refer to the official Frappe Framework documentation for version-specific installation instructions.

## Notes

This repository contains source code, not a complete database or ready-to-run environment.

A new site and its configuration must be created separately.
