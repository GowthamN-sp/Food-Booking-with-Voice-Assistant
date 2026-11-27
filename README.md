# Savora

Savora is a full-stack food ordering demo with **Echo**, an assistant that takes spoken or typed commands. Browse the menu, add dishes to your cart, and ask Echo to find a dish or check your subtotal.

[Open the live demo](https://savora-food-nine.vercel.app) · [API health check](https://savora-api-tzr7.onrender.com/health/)

The first visit after inactivity may take a minute while the Render Free backend starts. Savora is a portfolio project. Online checkout uses Razorpay Test Mode.

## Features

| Feature | What you can do |
| --- | --- |
| Menu | Browse 30 dishes by category and see prices in INR. |
| Cart | Add items as a guest and sign in to continue to checkout. |
| Echo assistant | Try “Find pizza,” “Add one masala dosa,” or “Cart total.” Echo accepts typed commands and supports speech in compatible browsers. |
| Checkout | Choose cash on delivery or the Razorpay test payment flow. |
| Orders | Sign in to view your order history. |

## Architecture

The React frontend runs on Vercel and calls a Django API on Render. PostgreSQL on Neon stores the menu, accounts, carts, orders, and inventory. Echo uses browser speech recognition to turn speech into text, and the backend can use Groq to interpret commands. Django calculates the payable amount from current prices and manages stock reservations during checkout.

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite |
| Backend | Django, Gunicorn |
| Database | PostgreSQL, Neon |
| Voice and commands | Web Speech API, Groq |
| Payments | Razorpay Test Mode |
| Hosting | Vercel, Render |

## Repository layout

| Path | Contents |
| --- | --- |
| [`FrontEnd/`](FrontEnd/) | React storefront, Echo interface, and bundled food images |
| [`Backend/`](Backend/) | Django API, migrations, tests, and menu fixtures |
| [`render.yaml`](render.yaml) | Render service definition |

## Author

**Gowtham N** · [GitHub](https://github.com/GowthamN-sp) · [LinkedIn](https://www.linkedin.com/in/gowtham--n/)
