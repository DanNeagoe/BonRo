package ro.combatevaziune.tests;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import ro.combatevaziune.support.TestResultLogger;

import java.time.Duration;

/**
 * Clasa de baza pentru toate testele: porneste/opreste browserul si expune
 * adresa aplicatiei. Testele concrete o extind si folosesc {@link #driver} si
 * {@link #BASE_URL}.
 */
@ExtendWith(TestResultLogger.class)
public abstract class BaseTest {

    /** Adresa la care ruleaza aplicatia (npm run dev). Poate fi suprascrisa cu -DbaseUrl=... */
    protected static final String BASE_URL =
            System.getProperty("baseUrl", "http://localhost:5173");

    protected WebDriver driver;

    @BeforeEach
    void setUp() {
        ChromeOptions options = new ChromeOptions();
        // Ruleaza fara fereastra daca pornesti cu -Dheadless=true (util in CI)
        if (Boolean.getBoolean("headless")) {
            options.addArguments("--headless=new");
        }
        // Selenium Manager descarca driverul automat - fara WebDriverManager
        driver = new ChromeDriver(options);
        driver.manage().window().maximize();
        driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(2));
    }

    @AfterEach
    void tearDown() {
        if (driver != null) {
            driver.quit();
        }
    }
}
