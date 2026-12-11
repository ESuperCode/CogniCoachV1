// cognicoachai.com: signed-in athletes go straight to their workout, everyone else (and crawlers) to the landing page
(function () {
    var signedIn = false;
    try { var s = JSON.parse(localStorage.getItem('cognicoach-account') || 'null'); signedIn = !!(s && s.token); } catch (e) {}
    window.location.replace(signedIn ? '/CogniCoachV1/' : '/CogniCoachV1/welcome.html');
})();
