import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, Alert, Platform, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { ResponsiveContainer } from '../components/ResponsiveContainer';
import { AppHeader } from '../components/AppHeader';
import { useTheme } from '../context/ThemeContext';

type Group = {
    id: string;
    name: string;
    code: string;
};

export default function DashboardScreen() {
    const [loading, setLoading] = useState(true);
    const [groups, setGroups] = useState<Group[]>([]);

    // Fetch Data
    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Get User
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                router.replace('/');
                return;
            }



            // 3. Get Groups (via group_members)
            const { data: membersData, error: membersError } = await supabase
                .from('group_members')
                .select(`
                    group_id,
                    groups (
                        id,
                        name,
                        code
                    )
                `)
                .eq('user_id', user.id);

            if (membersError) throw membersError;

            // Format data nicely
            const formattedGroups = membersData.map((item: any) => item.groups) as Group[];
            setGroups(formattedGroups);

        } catch (error: any) {
            console.error('Dashboard Error:', error);
            // Handle Auth Errors (Invalid Refresh Token, etc)
            if (error?.message?.includes('Refresh Token') || error?.message?.includes('Not Found') || error?.code === 'PGRST301') {
                // Force logout and redirect
                await supabase.auth.signOut();
                router.replace('/');
                return;
            }
            Alert.alert('Erro', 'Não foi possível carregar seus dados.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.replace('/');
    };

    const isWeb = Platform.OS === 'web';
    const { colors, theme } = useTheme();
    const { width } = useWindowDimensions();

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    showLogout={true}
                />

                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                        <View style={styles.content}>

                            {/* Hero / Quick Actions */}
                            <View style={styles.heroSection}>
                                <Text style={[
                                    styles.heroTitle,
                                    {
                                        color: theme === 'dark' ? '#fff' : '#000',
                                        fontSize: width < 380 ? 24 : 28
                                    }
                                ]}>
                                    O que vamos jogar hoje?
                                </Text>
                                <View style={styles.actionGrid}>
                                    <Pressable
                                        style={[styles.actionCard, styles.createCard]}
                                        onPress={() => router.push('/team/create')}
                                    >
                                        <View style={styles.actionIconCircle}>
                                            <Text style={styles.actionIcon}>🏆</Text>
                                        </View>
                                        <View>
                                            <Text style={styles.actionCardTitle}>CRIAR TIME</Text>
                                            <Text style={styles.actionCardSubtitle}>Comece sua liga</Text>
                                        </View>
                                    </Pressable>

                                    <Pressable
                                        style={[styles.actionCard, styles.joinCard]}
                                        onPress={() => router.push('/team/join')}
                                    >
                                        <View style={styles.actionIconCircleSecondary}>
                                            <Text style={styles.actionIcon}>🎫</Text>
                                        </View>
                                        <View>
                                            <Text style={[styles.actionCardTitle, { color: '#fff' }]}>ENTRAR EM TIME</Text>
                                            <Text style={[styles.actionCardSubtitle, { color: '#ddd' }]}>Use um código</Text>
                                        </View>
                                    </Pressable>
                                </View>
                            </View>

                            {/* Groups List */}
                            <View style={styles.sectionHeader}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>SEUS TIMES</Text>
                                <View style={styles.sectionDivider} />
                            </View>

                            {loading ? (
                                <ActivityIndicator size="large" color={Colors.brand.gold} style={{ marginTop: 20 }} />
                            ) : groups.length === 0 ? (
                                <View style={[styles.emptyState, { borderColor: theme === 'dark' ? 'rgba(255,215,0,0.3)' : '#ccc' }]}>
                                    <Text style={styles.emptyIcon}>⚽</Text>
                                    <Text style={[styles.emptyStateText, { color: colors.text }]}>Nenhum time por aqui...</Text>
                                    <Text style={[styles.emptyStateSubtext, { color: colors.subText }]}>Que tal criar o seu primeiro time agora?</Text>
                                </View>
                            ) : (
                                <View style={isWeb ? styles.gridContainer : styles.listContainer}>
                                    {groups.map(group => (
                                        <Pressable
                                            key={group.id}
                                            style={[styles.groupCard, isWeb && styles.groupCardWeb]}
                                            onPress={() => router.push(`/team/${group.id}`)}
                                        >
                                            <View style={styles.cardContent}>
                                                <View style={styles.groupIcon}>
                                                    <Text style={styles.groupIconText}>{group.name.substring(0, 2).toUpperCase()}</Text>
                                                </View>
                                                <View style={styles.groupInfo}>
                                                    <Text style={styles.groupName} numberOfLines={1}>{group.name}</Text>
                                                    <View style={styles.codeContainer}>
                                                        <Text style={styles.codeLabel}>CÓDIGO:</Text>
                                                        <Text style={styles.groupCode}>{group.code}</Text>
                                                    </View>
                                                </View>
                                                <View style={styles.cardArrow}>
                                                    <Text style={styles.arrowText}>→</Text>
                                                </View>
                                            </View>
                                        </Pressable>
                                    ))}
                                </View>
                            )}
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingBottom: 40,
    },
    content: {
        padding: Platform.OS === 'web' ? 40 : 20,
        paddingTop: 32,
        maxWidth: 1400, // Increased from 1600 (wait, it was already 1600, let's make it more consistent)
        width: '100%',
        alignSelf: 'center',
    },
    // Hero Section
    heroSection: {
        marginBottom: 40,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: '900',
        marginBottom: 24,
        letterSpacing: -0.5,
    },
    actionGrid: {
        flexDirection: 'row',
        gap: 16,
        flexWrap: 'wrap',
    },
    actionCard: {
        flex: 1,
        minWidth: 140,
        borderRadius: 24,
        padding: Platform.OS === 'web' ? 24 : 16,
        justifyContent: 'space-between',
        height: Platform.OS === 'web' ? 160 : 150, // Increased for mobile
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 8,
    },
    createCard: {
        backgroundColor: Colors.brand.gold,
    },
    joinCard: {
        backgroundColor: Colors.brand.purple,
    },
    actionIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(255,255,255,0.9)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    actionIconCircleSecondary: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    actionIcon: {
        fontSize: 24,
    },
    actionCardTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: '#000',
        marginBottom: 4,
        letterSpacing: 0.5,
    },
    actionCardSubtitle: {
        fontSize: 13,
        color: '#333',
        fontWeight: '600',
    },
    // Section Header
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        gap: 16,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '900',
        letterSpacing: 1,
    },
    sectionDivider: {
        flex: 1,
        height: 1,
        backgroundColor: '#ccc',
        opacity: 0.3,
    },
    // Empty State
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 48,
        borderRadius: 24,
        borderWidth: 2,
        borderStyle: 'dashed',
        opacity: 0.8,
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 16,
        opacity: 0.5,
    },
    emptyStateText: {
        fontWeight: 'bold',
        fontSize: 18,
        marginBottom: 8,
    },
    emptyStateSubtext: {
        fontSize: 14,
        textAlign: 'center',
    },
    // Group Cards
    listContainer: {
        gap: 16,
    },
    gridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 20,
    },
    groupCard: {
        backgroundColor: '#4b0082', // Fixed Purple as requested
        borderRadius: 20,
        marginBottom: Platform.OS === 'web' ? 0 : 16,
        borderWidth: 1,
        borderColor: Colors.brand.gold,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
        overflow: 'hidden',
    },
    groupCardWeb: {
        minWidth: 320,
        flex: 1,
    },
    cardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
    },
    groupIcon: {
        width: 60,
        height: 60,
        borderRadius: 20,
        backgroundColor: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    groupIconText: {
        color: Colors.brand.purple,
        fontWeight: '900',
        fontSize: 24,
    },
    groupInfo: {
        flex: 1,
    },
    groupName: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 20,
        marginBottom: 6,
    },
    codeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.2)',
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    codeLabel: {
        color: Colors.brand.gold,
        fontSize: 10,
        fontWeight: 'bold',
        marginRight: 6,
    },
    groupCode: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
        fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    cardArrow: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
    },
    arrowText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: -2,
    },
});
