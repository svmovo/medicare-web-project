# MediCare — a digital clinic in HTML / CSS / JavaScript

A complete digital clinic platform (appointment booking, a QR smart queue, medical records, prescriptions and treatment plans) built with **HTML + CSS + JavaScript** only — no server, no database and no framework.

Everything runs in the browser: the demo data (specialties, doctors, patients, appointments, tickets, records, site content) lives in JavaScript files, all the logic is JS — booking, check-in, ticket numbers, prescription, treatment plan, admin panel — and the state is stored in the user's `localStorage`.

## How to run it

The easiest way: open `index.html` by double-clicking it.

The better way (so every page shares the same session and data): run a small local server from the project folder:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/`.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Patient | patient@medicare.com | Patient@123 |
| Doctor | dr.ahmed@medicare.com | Doctor@123 |
| Receptionist | reception@medicare.com | Reception@123 |
| Admin | admin@medicare.com | Admin@123 |

The login page shows a card for each of the 4 accounts; clicking one fills the fields automatically.

## Pages

| File | Page |
| --- | --- |
| `index.html` | Home (hero + quick booking + doctors + patient reviews + FAQ) |
| `login.html` / `register.html` | Sign in / create a patient account |
| `doctors.html` | Doctor directory with search and filtering by specialty and fee |
| `doctor.html` | Doctor profile + choosing a day and time and confirming the booking |
| `appointments.html` | My appointments / all bookings by role + cancel + check-in |
| `queue.html` | The patient's smart queue (QR code + active ticket + today's tickets) |
| `queue-desk.html` | Reception desk: issue tickets, call the next one, change a ticket's status |
| `tv.html` | Waiting-room screen (ticket numbers only) |
| `records.html` | Medical record and diagnoses |
| `workspace.html` | Doctor's clinic: documenting the visit + prescription + treatment plan |
| `patients.html` | Patient directory |
| `profile.html` | Profile and editing your details |
| `prescriptions.html` | Digital prescriptions |
| `treatment-plans.html` | Treatment plans |
| `admin.html` | Admin panel: doctors, specialties, reception, notifications, partners, FAQ, patient reviews |
| `working-hours.html` | Doctors' weekly working hours |
| `access-denied.html` / `privacy.html` | Not authorized / privacy policy |

## Code layout

```
index.html … (every page is a standalone HTML file)
assets/
  css/medicare.css      project stylesheet (prebuilt Tailwind)
  css/site.css          MediCare theme (colours, hero, glass cards, footer)
  js/data.js            demo data (specialties, doctors, patients, appointments, tickets, records, site content)
  js/store.js           data layer: reading/writing localStorage + booking, queue and record logic
  js/app.js             shared helpers + header, footer, symptoms assistant + page guards by role
  js/medicare-icons.js  local SVG icons
  js/medicare-qr.js     draws a QR code as SVG
  js/medicare-bot3d.js  the 3D medical assistant
  js/site.js            UI interactions (dropdowns, calendar, notifications, toast)
  img/hero-doctor.jpg
  lib/three.min.js
```

Each page ends with a small `<script>` that renders its content from `MC.db` and handles the events, and the header, footer and assistant are injected automatically by `MC.shell()` according to the user's role.

## Business rules

- Booking is for patients only, and it validates: the doctor's working day, the working hours, the appointment grid (visit duration), no double booking of the same slot, and no past date.
- Check-in issues an incrementing `Q-001` ticket number, and the queue moves: waiting → called → in the visit → completed.
- The waiting-room screen shows ticket numbers only, with no patient names.
- Only the doctor documents the visit, and the prescription and the treatment plan are generated from the same screen.
- Admin panel: add a doctor / specialty / receptionist, send notifications, edit partners, FAQ and patient reviews.

## Notes

- There is no back end: all the data lives in `localStorage` under the key `medicare_demo_v1`, and the session under `medicare_session_v1`.
- The footer has a **Reset demo data** button that returns everything to its default state.
- The passwords here are for display only (plain text) because this is demo data in the browser, and it is not a pattern to repeat in a real project.

## Team

| Name | University ID |
| --- | --- |
| Mohamed Nader | 2306110 |
| Basil Ehab | 2306023 |
| Masoud Mahmoud | 2306085 |
| Sameh Mahmoud | 2306012 |

## Work split

| Member | Part |
| --- | --- |
| Member 1 | Public pages: home, sign in, register, doctor directory and doctor profile — layout, search and filtering, and the booking form |
| Member 2 | Booking rules and the patient area: appointments, the smart queue, profile and the medical record |
| Member 3 | The clinic day: reception desk, waiting-room screen, the doctor's workspace, patients, prescriptions and treatment plans |
| Member 4 | Admin panel and working hours, the shared data layer and styling, and testing the four roles end to end |
