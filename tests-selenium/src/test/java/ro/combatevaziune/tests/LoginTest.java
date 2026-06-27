package ro.combatevaziune.tests;

import org.junit.jupiter.api.*;
import ro.combatevaziune.pages.LoginPage;
import ro.combatevaziune.support.TestConfig;

import static org.junit.jupiter.api.Assertions.*;

@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class LoginTest extends BaseTest {

    private LoginPage loginPage;

    @BeforeEach
    void initPage() {
        loginPage = new LoginPage(driver, BASE_URL);
    }

    @Test
    @Order(1)
    @DisplayName("Login cu credentiale gresite afiseaza mesaj de eroare")
    void loginCuCredentialeGresite_afiseazaEroare() {
        loginPage.open();
        loginPage.login("inexistent@test.com", "parolaGresita123");

        String eroare = loginPage.getErrorText();
        assertEquals("Adresa de email sau parola sunt greșite.", eroare,
                "Trebuie afisat mesajul de eroare pentru credentiale invalide");
    }

    @Test
    @Order(2)
    @DisplayName("Login cu credentiale valide redirectioneaza din pagina /login")
    void loginCuCredentialeValide_redirectioneaza() {
        String email = TestConfig.testUserEmail();
        String password = TestConfig.testUserPassword();

        // Daca lipsesc credentialele, testul esueaza cu un mesaj clar (nu mai e sarit).
        assertNotNull(email, "Lipseste emailul: completeaza src/test/resources/test.properties "
                + "sau seteaza variabila TEST_USER_EMAIL");
        assertNotNull(password, "Lipseste parola: completeaza src/test/resources/test.properties "
                + "sau seteaza variabila TEST_USER_PASSWORD");

        loginPage.open();
        loginPage.login(email, password);

        assertTrue(loginPage.isRedirectedAfterLogin(),
                "Dupa login reusit utilizatorul trebuie scos din pagina /login");
    }
}
