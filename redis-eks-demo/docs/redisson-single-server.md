# Redisson single-server mode (Redis standalone)

Use **single-server mode** against the **Route53 A record** that resolves to **one private IP**. Do **not** point Redisson at the internal NLB DNS name from `kubectl`, because that name may resolve to multiple addresses and can trigger multi-endpoint client behavior.

## Java example

```java
import org.redisson.Redisson;
import org.redisson.api.RedissonClient;
import org.redisson.config.Config;

public class RedisStandaloneClientExample {
    public static void main(String[] args) throws Exception {
        String redisHost = "redis-alpha.dev-01.redis-demo.internal";

        RedisDnsGuard.validateSingleAddress(redisHost);

        Config config = new Config();

        config.useSingleServer()
            .setAddress("redis://" + redisHost + ":6379")
            .setPassword(System.getenv("REDIS_PASSWORD"))
            .setDnsMonitoringInterval(-1)
            .setConnectionMinimumIdleSize(1)
            .setConnectionPoolSize(5)
            .setSubscriptionConnectionMinimumIdleSize(1)
            .setSubscriptionConnectionPoolSize(5);

        RedissonClient redisson = Redisson.create(config);

        try {
            redisson.getBucket("demo-key").set("hello from redis standalone");
            System.out.println(redisson.getBucket("demo-key").get());
        } finally {
            redisson.shutdown();
        }
    }
}
```

**Correct:**

```java
config.useSingleServer()
```

**Wrong:**

```java
config.useClusterServers()
```

## DNS guard (fail fast)

```java
import java.net.InetAddress;
import java.util.Arrays;

public final class RedisDnsGuard {
    private RedisDnsGuard() {
    }

    public static void validateSingleAddress(String hostname) throws Exception {
        InetAddress[] addresses = InetAddress.getAllByName(hostname);

        if (addresses.length != 1) {
            throw new IllegalStateException(
                "Redisson single-server mode requires exactly one IP for hostname "
                    + hostname
                    + " but DNS returned "
                    + addresses.length
                    + ": "
                    + Arrays.toString(addresses)
                    + ". Use the single-IP Route53 A record, not the NLB DNS name."
            );
        }
    }
}
```

The application must call `RedisDnsGuard.validateSingleAddress` before constructing the Redisson client.

## Terminology

- **Redis server mode:** standalone
- **Redis config:** `cluster-enabled no`
- **Redisson client mode:** single-server mode
- **Redisson Java API:** `config.useSingleServer()`

Avoid describing this demo as “Redis Cluster”, “cluster mode”, “Redisson cluster mode”, “Sentinel”, or “replication mode” unless you are explicitly documenting unsupported options.
