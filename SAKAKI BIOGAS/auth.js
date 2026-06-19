function sakakiAuth() {
    function parseStorage(key) {
        try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
    }

    function getAccount() {
        return parseStorage('sakakiAccount');
    }

    function setAccount(account) {
        localStorage.setItem('sakakiAccount', JSON.stringify(account));
    }

    function getCurrentUser() {
        return parseStorage('sakakiUser');
    }

    function setCurrentUser(user) {
        localStorage.setItem('sakakiUser', JSON.stringify(user));
    }

    function clearCurrentUser() {
        localStorage.removeItem('sakakiUser');
    }

    function signOut() {
        localStorage.removeItem('sakakiUser');
        window.location.href = 'signin.html';
    }

    function updateAuthMenu() {
        const signOutBtns = document.querySelectorAll('.auth-sign-out');
        const signInLinks = document.querySelectorAll('.auth-sign-in');
        const signUpLinks = document.querySelectorAll('.auth-sign-up');
        const current = getCurrentUser();

        if (!signOutBtns.length) return;

        if (current) {
            signOutBtns.forEach(btn => btn.classList.remove('hidden'));
            signInLinks.forEach(link => link.classList.add('hidden'));
            signUpLinks.forEach(link => link.classList.add('hidden'));
        } else {
            signOutBtns.forEach(btn => btn.classList.add('hidden'));
            signInLinks.forEach(link => link.classList.remove('hidden'));
            signUpLinks.forEach(link => link.classList.remove('hidden'));
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        updateAuthMenu();
        const signOutBtns = document.querySelectorAll('.auth-sign-out');
        signOutBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                signOut();
            });
        });
        }
    });

    return {
        getAccount,
        setAccount,
        getCurrentUser,
        setCurrentUser,
        signOut,
        updateAuthMenu
    };
}

const auth = sakakiAuth();
