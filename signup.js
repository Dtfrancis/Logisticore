document.addEventListener("DOMContentLoaded", () => {
    const googleSignInButton = document.getElementById("googleSignIn");
    const facebookSignInButton = document.getElementById("facebookSignIn");

    const auth = firebase.auth();

    const handleSignIn = (provider) => {
        auth.signInWithPopup(provider)
            .then((result) => {
                // This gives you a Google Access Token. You can use it to access the Google API.
                const credential = result.credential;
                const token = credential.accessToken;
                // The signed-in user info.
                const user = result.user;
                console.log("Signed in user:", user);
                // Redirect to the business information page
                window.location.href = "business-info.html";
            }).catch((error) => {
                // Handle Errors here.
                const errorCode = error.code;
                const errorMessage = error.message;
                // The email of the user's account used.
                const email = error.email;
                // The firebase.auth.AuthCredential type that was used.
                const credential = error.credential;
                console.error("Authentication error:", errorMessage);
                alert(`Error: ${errorMessage}`);
            });
    };

    googleSignInButton.addEventListener("click", () => {
        const provider = new firebase.auth.GoogleAuthProvider();
        handleSignIn(provider);
    });

    facebookSignInButton.addEventListener("click", () => {
        const provider = new firebase.auth.FacebookAuthProvider();
        handleSignIn(provider);
    });
});