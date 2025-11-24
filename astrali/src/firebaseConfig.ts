import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyCw96gn2InPsS2iKo2azO5_2efStfOvxkA",
    authDomain: "astrali-c8d76.firebaseapp.com",
    projectId: "astrali-c8d76",
    storageBucket: "astrali-c8d76.firebasestorage.app",
    messagingSenderId: "76957245400",
    appId: "1:76957245400:web:4b46f0b921082549095cad",
    measurementId: "G-7LLKHMNKH2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// Initialize Auth and Firestore for the app
export const auth = getAuth(app);
export const db = getFirestore(app);
