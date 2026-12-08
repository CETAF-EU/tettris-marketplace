
# [TETTRIs Marketplace](https://marketplace.cetaf.org/)

## Overview

**TETTRIs Marketplace** is a platform developed under **TETTRIs Work Package 3**, a collaboration between **CETAF** and **DiSSCo**. The project aims to create a marketplace for research and technical services, enhancing access to biodiversity data and supporting data sharing between organizations. This marketplace leverages modern web technologies such as **React**, **TypeScript**, and **Vite** to provide an efficient, scalable, and interactive web application for users.

## Technologies Used

- **React**: A JavaScript library for building user interfaces.
- **TypeScript**: A superset of JavaScript that adds static types.
- **Vite**: A build tool that provides fast development with Hot Module Replacement (HMR).

---

## How to Get Started

1. **Clone the Repository**: Start by cloning the repository to your local machine.

```bash
git clone https://github.com/CETAF-EU/tettris-marketplace.git
```

2. **Install Dependencies**:

```bash
npm install
```
3. **Set the env variables**:

```bash
cp .env.example .env
```
Fill in the values `.env.example` leaves empty. They must match the API's settings; contact the CETAF Developers for them. Every value ends up in the public site, so never put a secret in it.

4. **Run the Development Server**:

```bash
npm start
```

The application will be available at `http://localhost:****`.

---

## Collaboration between CETAF and DiSSCo

**CETAF** (Consortium of European Taxonomic Facilities) and **DiSSCo** (Distributed System of Scientific Collections) are collaborating to bring together their expertise in managing biodiversity data. TETTRIs Marketplace is a core component of this collaboration, aimed at fostering the exchange of biodiversity data across institutions and creating a shared technical infrastructure for the scientific community.

This project will allow researchers and data managers to easily access, share, and collaborate on biodiversity data, while adhering to best practices for data interoperability and long-term sustainability.

---
