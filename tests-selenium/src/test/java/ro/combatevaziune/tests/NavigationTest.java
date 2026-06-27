package ro.combatevaziune.tests;

import org.junit.jupiter.api.*;
import ro.combatevaziune.pages.LoginPage;
import ro.combatevaziune.pages.ResetPasswordPage;
import ro.combatevaziune.pages.SignUpPage;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Teste de navigare intre paginile de autentificare. Verifica faptul ca
 * link-urile duc catre rutele corecte.
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class NavigationTest extends BaseTest {

    @Test
    @Order(1)
    @DisplayName("Linkul 'Creeaza cont' duce la pagina de inregistrare")
    void linkCreeazaCont_ducLaInregistrare() {
        LoginPage loginPage = new LoginPage(driver, BASE_URL).open();
        loginPage.clickSignUpLink();

        assertTrue(loginPage.urlContains("/inregistrare"),
                "Dupa click pe 'Creeaza cont' URL-ul trebuie sa fie /inregistrare");
    }

    @Test
    @Order(2)
    @DisplayName("Linkul 'Ai uitat parola?' duce la pagina de resetare")
    void linkResetareParola_ducLaResetare() {
        LoginPage loginPage = new LoginPage(driver, BASE_URL).open();
        loginPage.clickResetLink();

        assertTrue(loginPage.urlContains("/resetareParola"),
                "Dupa click pe 'Ai uitat parola?' URL-ul trebuie sa fie /resetareParola");
    }

    @Test
    @Order(3)
    @DisplayName("Linkul 'Ai deja cont? Login' din inregistrare duce la login")
    void linkAiDejaCont_dinInregistrareDucLaLogin() {
        SignUpPage signUpPage = new SignUpPage(driver, BASE_URL).open();
        signUpPage.clickLoginLink();

        assertTrue(signUpPage.urlContains("/login"),
                "Dupa click pe 'Ai deja cont? Login' URL-ul trebuie sa fie /login");
    }

    @Test
    @Order(4)
    @DisplayName("Linkul 'Inapoi la login' din resetare duce la login")
    void linkInapoiLaLogin_dinResetareDucLaLogin() {
        ResetPasswordPage resetPage = new ResetPasswordPage(driver, BASE_URL).open();
        resetPage.clickBackToLogin();

        assertTrue(resetPage.urlContains("/login"),
                "Dupa click pe 'Inapoi la login' URL-ul trebuie sa fie /login");
    }
}
