# Book Club Web Application

This is a Firebase-based book club web application where users can track their
reading progress, manage personal book lists, and interact within a shared
book club environment.

The project was developed as a personal learning and portfolio project.

---

## Features

### User Authentication
- Email & password registration
- Email verification required for login
- Login / logout functionality
- Password reset via email
- User profile display and username update

### Reading & Book Management
- Add books with details (title, author, genre, publisher, pages)
- Reading statuses:
  - Currently reading
  - Finished
  - Planned to read
- Track current reading page
- Personal private notes for each book
- Mark books as favorites
- Delete books from personal lists

### Recommendation System
- Recommend books to the club
- Add notes to recommendations
- View recommendations shared by other members on the home page

### Club Book System
- Define a current club book (admin only)
- View who is reading the club book and their progress
- Move current club books to club history
- View past club books

### Club Interaction
- See which users are reading a specific book
- View club members list
- Search users inside the club

### Search
- Global search across:
  - Books
  - Authors
  - Users
- Search functionality inside the About / Club section

### Theme Support
- Book-themed (brown) mode
- Light mode
- Dark mode
- Theme preference stored in localStorage

### Admin Panel
- Manage users (activate / deactivate)
- Grant or remove admin privileges
- Edit home page and about page texts
- Manage club book history

---

## Technologies Used

- HTML5
- CSS3
- Bootstrap 5
- Vanilla JavaScript (ES Modules)
- Firebase
  - Authentication
  - Firestore Database
  - Firebase Hosting

---

## Project Structure

```text
/
├── index.html
├── app.js
├── firebase.json
├── 404.html
├── README.md
└── .gitignore
