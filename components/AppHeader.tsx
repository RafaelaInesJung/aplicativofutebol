import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Image, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { useTheme } from '../context/ThemeContext';

type Props = {
    title?: string;
    showBack?: boolean;
    showLogout?: boolean;
    userName?: string | null;
    avatarUrl?: string | null;
};

export function AppHeader({ title, showBack, showLogout, userName: propUserName, avatarUrl: propAvatarUrl }: Props) {
    const router = useRouter();
    const isWeb = Platform.OS === 'web';
    const { theme, toggleTheme } = useTheme();
    const [userData, setUserData] = useState<{ full_name: string; avatar_url: string | null } | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // If data is provided via props, use it
        if (propUserName) {
            setUserData({ full_name: propUserName, avatar_url: propAvatarUrl || null });
            return;
        }

        // Otherwise fetch globally
        async function fetchProfile() {
            setLoading(true);
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;

                const { data, error } = await supabase
                    .from('profiles')
                    .select('full_name, avatar_url')
                    .eq('id', user.id)
                    .single();

                if (data && !error) {
                    setUserData(data);
                }
            } catch (err) {
                console.error("Header fetch error:", err);
            } finally {
                setLoading(false);
            }
        }
        fetchProfile();
    }, [propUserName, propAvatarUrl]);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.replace('/');
    };

    const displayAvatar = propAvatarUrl || userData?.avatar_url;
    const name = propUserName || userData?.full_name;

    return (
        <View style={[styles.container, isWeb && styles.containerWeb]}>
            <View style={styles.contentWrapper}>
                <View style={styles.leftSection}>
                    {showBack && (
                        <Pressable onPress={() => router.back()} style={styles.iconButton}>
                            <Text style={styles.iconText}>←</Text>
                        </Pressable>
                    )}
                    {/* Logo or Title */}
                    <View style={styles.logoContainer}>
                        {!showBack && <Text style={styles.logoText}>ROOL<Text style={styles.logoHighlight}>PLAY</Text></Text>}
                        {title && <Text style={styles.pageTitle}>{showBack || isWeb ? "" : "|"} {title}</Text>}
                    </View>
                </View>

                <View style={styles.rightSection}>
                    <Pressable onPress={toggleTheme} style={styles.iconButton}>
                        <Text style={styles.iconText}>{theme === 'dark' ? '☀️' : '🌙'}</Text>
                    </Pressable>

                    <Pressable onPress={() => router.push('/profile')} style={styles.userInfo}>
                        {isWeb && name && <Text style={styles.userNameWeb}>Olá, {name.split(' ')[0]}</Text>}
                        {loading ? (
                            <ActivityIndicator size="small" color={Colors.brand.gold} />
                        ) : displayAvatar ? (
                            <Image
                                source={{ uri: displayAvatar }}
                                style={styles.avatarSmall}
                                resizeMode="cover"
                            />
                        ) : (
                            <View style={[styles.avatarSmall, { justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.brand.gold }]}>
                                <Text style={{ fontSize: Platform.OS === 'web' ? 22 : 18 }}>👤</Text>
                            </View>
                        )}
                    </Pressable>

                    {showLogout && (
                        <Pressable onPress={handleLogout} style={styles.logoutButton}>
                            <Text style={styles.logoutText}>SAIR</Text>
                        </Pressable>
                    )}
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 16,
        paddingTop: Platform.OS === 'ios' ? 45 : 30, // Reduced mobile height
        backgroundColor: Colors.brand.purple,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,215,0,0.3)',
        zIndex: 100,
    },
    containerWeb: {
        paddingTop: 0,
        paddingHorizontal: 40,
        height: 80,
    },
    contentWrapper: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
    },
    leftSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Platform.OS === 'web' ? 16 : 10,
        flexShrink: 1,
    },
    rightSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Platform.OS === 'web' ? 24 : 12,
    },
    iconButton: {
        width: Platform.OS === 'web' ? 52 : 44,
        height: Platform.OS === 'web' ? 52 : 44,
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconText: {
        color: '#fff',
        fontSize: Platform.OS === 'web' ? 28 : 24,
        fontWeight: 'bold',
    },
    logoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    logoText: {
        color: '#fff',
        fontSize: Platform.OS === 'web' ? 24 : 20,
        fontWeight: '900',
        letterSpacing: -0.5,
    },
    logoHighlight: {
        color: Colors.brand.gold,
    },
    pageTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '900',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    userInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    userNameWeb: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 14,
    },
    avatarSmall: {
        width: Platform.OS === 'web' ? 40 : 32,
        height: Platform.OS === 'web' ? 40 : 32,
        borderRadius: Platform.OS === 'web' ? 20 : 16,
        borderWidth: 1.5,
        borderColor: '#fff',
    },
    logoutButton: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        backgroundColor: 'rgba(255,107,107,0.1)',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,107,107,0.3)',
    },
    logoutText: {
        color: '#ff6b6b',
        fontSize: 10,
        fontWeight: 'bold',
    }
});
